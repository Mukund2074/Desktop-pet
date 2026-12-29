//! Finds panels inside other apps (editor terminal, chat box, DevTools...) so the panda can sit on them.
//! Off unless the user turns it on, and it needs the Accessibility permission. Only positions, sizes and technical
//! class names are read, never text. Apps built on Chromium only describe their panels when asked to; that is switched
//! on just for the app he is near and switched off again when he leaves, when the option is off, and when we quit.
use crate::desktop::{Rect, Watch, Win};
use core_foundation::{
    array::{CFArray, CFArrayGetTypeID, CFArrayRef},
    base::{CFGetTypeID, CFHash, CFType, CFTypeRef, TCFType},
    boolean::CFBoolean,
    dictionary::{CFDictionary, CFDictionaryRef},
    string::{CFString, CFStringRef},
};
use core_graphics::geometry::{CGPoint, CGSize};
use serde::Serialize;
use std::{collections::HashMap, ffi::c_void, sync::Mutex, time::{Duration, Instant}};
use tauri::{AppHandle, Manager, State};

/// A panel's top edge, measured from the corner of its window so that it stays right while the window moves.
#[derive(Clone, PartialEq, Serialize)]
pub struct Panel { id: String, x: f64, y: f64, w: f64 }

#[derive(Default)]
struct Shared { on: bool, awake: bool, wins: Vec<Win>, found: HashMap<i64, Vec<Panel>>, asked: HashMap<i32, (&'static str, Instant)> }
#[derive(Default)]
pub struct Panels(Mutex<Shared>);

impl Panels {
    /// Called with every fresh window list: remembers it for the search and adds the panels that are known.
    pub fn attach(&self, wins: &mut [Win]) {
        let mut s = self.0.lock().unwrap();
        s.awake = true;
        if !s.on { return }
        s.wins = wins.to_vec();
        for w in wins { if let Some(p) = s.found.get(&w.id) { w.panels = p.clone() } }
    }
    pub fn rest(&self) { self.0.lock().unwrap().awake = false }
}

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    static kAXTrustedCheckOptionPrompt: CFStringRef;
    fn AXIsProcessTrustedWithOptions(options: CFDictionaryRef) -> bool;
    fn AXUIElementCreateApplication(pid: i32) -> CFTypeRef;
    fn AXUIElementCreateSystemWide() -> CFTypeRef;
    fn AXUIElementSetMessagingTimeout(e: CFTypeRef, seconds: f32) -> i32;
    fn AXUIElementCopyAttributeValue(e: CFTypeRef, name: CFStringRef, out: *mut CFTypeRef) -> i32;
    fn AXUIElementCopyMultipleAttributeValues(e: CFTypeRef, names: CFArrayRef, options: u32, out: *mut CFArrayRef) -> i32;
    fn AXUIElementSetAttributeValue(e: CFTypeRef, name: CFStringRef, value: CFTypeRef) -> i32;
    fn AXValueGetTypeID() -> usize;
    fn AXValueGetValue(v: CFTypeRef, kind: u32, out: *mut c_void) -> bool;
    fn _AXUIElementGetWindow(e: CFTypeRef, id: *mut u32) -> i32;
}

fn trusted(ask: bool) -> bool {
    unsafe {
        let key = CFString::wrap_under_get_rule(kAXTrustedCheckOptionPrompt);
        AXIsProcessTrustedWithOptions(CFDictionary::from_CFType_pairs(&[(key, CFBoolean::from(ask))]).as_concrete_TypeRef())
    }
}
fn app(pid: i32) -> CFType { unsafe { CFType::wrap_under_create_rule(AXUIElementCreateApplication(pid)) } }
fn get(e: &CFType, name: &'static str) -> Option<CFType> {
    let mut v: CFTypeRef = std::ptr::null();
    let r = unsafe { AXUIElementCopyAttributeValue(e.as_CFTypeRef(), CFString::from_static_string(name).as_concrete_TypeRef(), &mut v) };
    (r == 0 && !v.is_null()).then(|| unsafe { CFType::wrap_under_create_rule(v) })
}
fn set(e: &CFType, name: &'static str, on: bool) -> i32 {
    unsafe { AXUIElementSetAttributeValue(e.as_CFTypeRef(), CFString::from_static_string(name).as_concrete_TypeRef(), CFBoolean::from(on).as_CFTypeRef()) }
}
fn items(v: &CFType) -> Vec<CFType> {
    if unsafe { CFGetTypeID(v.as_CFTypeRef()) != CFArrayGetTypeID() } { return vec![] }
    let a: CFArray<CFType> = unsafe { CFArray::wrap_under_get_rule(v.as_CFTypeRef() as _) };
    a.iter().map(|i| i.clone()).collect()
}
fn frame(pos: &CFType, size: &CFType) -> Option<Rect> {
    let (mut p, mut s) = (CGPoint::new(0.0, 0.0), CGSize::new(0.0, 0.0));
    unsafe {
        if CFGetTypeID(pos.as_CFTypeRef()) != AXValueGetTypeID() || CFGetTypeID(size.as_CFTypeRef()) != AXValueGetTypeID() { return None }
        (AXValueGetValue(pos.as_CFTypeRef(), 1, &mut p as *mut _ as _) && AXValueGetValue(size.as_CFTypeRef(), 2, &mut s as *mut _ as _))
            .then(|| Rect { x: p.x, y: p.y, w: s.width, h: s.height })
    }
}
fn many(e: &CFType, names: &CFArray<CFString>) -> Option<Vec<CFType>> {
    let mut out: CFArrayRef = std::ptr::null();
    if unsafe { AXUIElementCopyMultipleAttributeValues(e.as_CFTypeRef(), names.as_concrete_TypeRef(), 0, &mut out) } != 0 || out.is_null() { return None }
    Some(items(&unsafe { CFType::wrap_under_create_rule(out as _) }))
}
fn names(list: &[&'static str]) -> CFArray<CFString> { CFArray::from_CFTypes(&list.iter().map(|n| CFString::from_static_string(n)).collect::<Vec<_>>()) }

/// Panels of VS Code style editors, their chat boxes, and browser DevTools.
fn is_panel(class: &str) -> bool {
    matches!(class, "split-view-view" | "composite" | "shadow-split-widget-contents" | "tabbed-pane-content") || class.starts_with("inputContainer")
}

struct Seen { e: CFType, at: Rect }

/// Every panel edge in one window; None if the app did not answer.
fn search(window: &CFType, at: Rect) -> Option<Vec<Seen>> {
    let want = names(&["AXPosition", "AXSize", "AXRole", "AXDOMClassList", "AXChildren"]);
    let (mut out, mut todo, mut n, t0) = (Vec::<Seen>::new(), vec![(window.clone(), 0)], 0, Instant::now());
    while let Some((e, depth)) = todo.pop() {
        n += 1;
        if n > 5000 || t0.elapsed() > Duration::from_millis(1500) { break }
        let Some(v) = many(&e, &want).filter(|v| v.len() == 5) else { if depth == 0 { return None } else { continue } };
        let Some(r) = frame(&v[0], &v[1]) else { continue };
        if r.w < 160.0 || r.h < 60.0 { continue }
        let role = v[2].downcast::<CFString>().map(|s| s.to_string()).unwrap_or_default();
        let hit = matches!(role.as_str(), "AXScrollArea" | "AXSplitGroup") && v[3].downcast::<CFString>().is_none() && items(&v[3]).is_empty()
            || items(&v[3]).iter().filter_map(|c| c.downcast::<CFString>()).any(|c| is_panel(&c.to_string()));
        // the window's own top edge is already known, and a panel must really be inside
        if depth > 0 && hit && r.y > at.y + 60.0 && r.y < at.y + at.h - 20.0 && r.x > at.x - 4.0 && r.x + r.w < at.x + at.w + 4.0 { out.push(Seen { e: e.clone(), at: r }) }
        if depth < 60 { todo.extend(items(&v[4]).into_iter().map(|c| (c, depth + 1))) }
    }
    // nested boxes share their top edge: keep the highest and widest of each group
    out.sort_by(|a, b| a.at.y.total_cmp(&b.at.y).then(b.at.w.total_cmp(&a.at.w)));
    let mut keep: Vec<Seen> = Vec::new();
    for s in out { if !keep.iter().any(|k| s.at.y - k.at.y < 40.0 && s.at.x >= k.at.x - 4.0 && s.at.x + s.at.w <= k.at.x + k.at.w + 4.0) { keep.push(s) } }
    Some(keep)
}

/// Chromium apps describe their panels only on request. Remembers what we switched on, never what was on already.
fn wake(state: &Panels, w: &Win, e: &CFType) {
    let mut s = state.0.lock().unwrap();
    if let Some(a) = s.asked.get_mut(&w.pid) { a.1 = Instant::now(); return }
    let browser = ["Chrome", "Brave", "Edge", "Chromium", "Vivaldi", "Opera", "Arc"].iter().any(|b| w.owner.contains(b));
    let key = if browser { "AXEnhancedUserInterface" } else { "AXManualAccessibility" };
    if get(e, key).and_then(|v| v.downcast::<CFBoolean>()).is_some_and(bool::from) { return }
    let r = set(e, key, true);
    if r == 0 || browser { s.asked.insert(w.pid, (key, Instant::now())); } // browsers report an error although it works
}
/// Switches the detailed description off again for apps he has not been near for `idle`.
fn quiet(state: &Panels, idle: Duration) {
    let mut s = state.0.lock().unwrap();
    s.asked.retain(|pid, (key, used)| { let old = used.elapsed() >= idle; if old { set(&app(*pid), key, false); } !old });
}
pub fn quit(handle: &AppHandle) { let s = handle.state::<Panels>(); s.0.lock().unwrap().on = false; quiet(&s, Duration::ZERO) }

/// The windows his body and his feet are over, front-most first.
fn under(wins: &[Win], near: Rect) -> Vec<Win> {
    let x = near.x + near.w / 2.0;
    let mut out: Vec<Win> = Vec::new();
    for y in [near.y + near.h / 2.0, near.y + near.h - 50.0] {
        if let Some(w) = wins.iter().find(|w| x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h) { if !out.iter().any(|o| o.id == w.id) { out.push(w.clone()) } }
    }
    out
}

pub fn follow(handle: AppHandle) {
    let state = handle.state::<Panels>();
    let place = names(&["AXPosition", "AXSize"]);
    unsafe { AXUIElementSetMessagingTimeout(CFType::wrap_under_create_rule(AXUIElementCreateSystemWide()).as_CFTypeRef(), 0.3); }
    let (mut seen, mut next, mut allowed) = (HashMap::<i64, Vec<Seen>>::new(), HashMap::<i64, Instant>::new(), (false, Instant::now()));
    loop {
        let (on, wins) = { let s = state.0.lock().unwrap(); (s.on && s.awake, s.wins.clone()) };
        if on && !allowed.0 && Instant::now() >= allowed.1 { allowed = (trusted(false), Instant::now() + Duration::from_secs(2)) }
        if !on || !allowed.0 {
            seen.clear(); next.clear(); quiet(&state, Duration::ZERO); state.0.lock().unwrap().found.clear(); allowed.0 = false;
            std::thread::sleep(Duration::from_millis(500));
            continue;
        }
        let (near, fast, _) = *handle.state::<Watch>().0.lock().unwrap();
        let here = under(&wins, near);
        seen.retain(|id, _| here.iter().any(|w| w.id == *id));
        for w in &here {
            let at = Rect { x: w.x, y: w.y, w: w.w, h: w.h };
            // quick look: did the known panels move, or go away?
            let mut lost = false;
            if let Some(list) = seen.get_mut(&w.id) {
                for s in list.iter_mut() { match many(&s.e, &place).filter(|v| v.len() == 2).and_then(|v| frame(&v[0], &v[1])) { Some(r) if r.w >= 60.0 && r.h >= 20.0 => s.at = r, _ => lost = true } }
            }
            // full look: once in a while, and whenever something is gone
            if lost || next.get(&w.id).is_none_or(|t| Instant::now() >= *t) {
                let e = app(w.pid);
                wake(&state, w, &e);
                let win = get(&e, "AXWindows").map(|v| items(&v)).unwrap_or_default().into_iter().find(|x| { let mut id = 0; unsafe { _AXUIElementGetWindow(x.as_CFTypeRef(), &mut id) == 0 && id as i64 == w.id } });
                if let Some(list) = win.and_then(|x| search(&x, at)) { seen.insert(w.id, list); }
                let few = seen.get(&w.id).is_none_or(|l| l.is_empty());
                next.insert(w.id, Instant::now() + Duration::from_millis(if few { 700 } else { 1500 }));
            }
        }
        next.retain(|id, _| here.iter().any(|w| w.id == *id));
        quiet(&state, Duration::from_secs(20));
        {
            let mut s = state.0.lock().unwrap();
            s.found = here.iter().filter_map(|w| Some((w.id, seen.get(&w.id)?.iter().map(|p| Panel { id: format!("{:x}", unsafe { CFHash(p.e.as_CFTypeRef()) }), x: p.at.x - w.x, y: p.at.y - w.y, w: p.at.w }).collect()))).collect();
        }
        std::thread::sleep(Duration::from_millis(if fast { 50 } else { 250 }));
    }
}

/// The option in the settings window.
#[tauri::command]
pub fn sit_on_panels(state: State<Panels>, on: bool) { state.0.lock().unwrap().on = on }
/// Whether macOS lets us look; with `ask`, macOS shows its own question once.
#[tauri::command]
pub fn panels_allowed(ask: bool) -> bool { trusted(ask) }

#[cfg(test)]
mod tests {
    use super::*;
    /// Looks at the apps that are really open: cargo test --release -- --ignored --nocapture
    #[test]
    #[ignore]
    fn finds_panels_in_open_windows() {
        assert!(trusted(false), "needs the Accessibility permission");
        let (state, all) = (Panels::default(), crate::desktop::native_windows());
        for w in all.iter().filter(|w| w.w > 600.0 && w.h > 400.0) { wake(&state, w, &app(w.pid)) }
        std::thread::sleep(Duration::from_secs(3));
        for w in all.iter().filter(|w| w.w > 600.0 && w.h > 400.0) {
            let t = Instant::now();
            let win = get(&app(w.pid), "AXWindows").map(|v| items(&v)).unwrap_or_default().into_iter().find(|x| { let mut id = 0; unsafe { _AXUIElementGetWindow(x.as_CFTypeRef(), &mut id) == 0 && id as i64 == w.id } });
            let found = win.and_then(|x| search(&x, Rect { x: w.x, y: w.y, w: w.w, h: w.h }));
            println!("{} {}x{} at {},{}: {} ms", w.owner, w.w, w.h, w.x, w.y, t.elapsed().as_millis());
            match found { None => println!("   no answer"), Some(l) => for p in l { println!("   y {} x {}..{} height {}", p.at.y, p.at.x, p.at.x + p.at.w, p.at.h) } }
        }
        quiet(&state, Duration::ZERO);
        assert!(state.0.lock().unwrap().asked.is_empty());
    }
}
