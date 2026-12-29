//! Finds panels inside other apps (tabs, toolbars, editor terminal, chat box, DevTools...) so the panda can sit on them.
//! Off unless the user turns it on. Uses UI Automation; only positions, sizes, control types and technical class names
//! are read, never text. Chromium apps start describing their panels by themselves when they are asked.
//! Set DESKTOP_PET_LOG_PANELS=1 to write what was found to %TEMP%\desktop-pet-panels.txt.
use crate::desktop::{Rect, Watch, Win};
use serde::Serialize;
use std::{collections::HashMap, hash::{DefaultHasher, Hash, Hasher}, sync::Mutex, time::{Duration, Instant}};
use tauri::{AppHandle, Manager, State};
use windows::{
    core::{Interface, Result},
    Win32::{
        Foundation::{HWND, RECT},
        Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS},
        System::{Com::{CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, SAFEARRAY}, Ole::{SafeArrayAccessData, SafeArrayDestroy, SafeArrayGetUBound, SafeArrayUnaccessData}, Variant::VARIANT},
        UI::Accessibility::*,
    },
};

/// A panel's top edge, measured from the corner of its window so that it stays right while the window moves.
#[derive(Clone, PartialEq, Serialize)]
pub struct Panel { id: String, x: f64, y: f64, w: f64 }

#[derive(Default)]
struct Shared { on: bool, awake: bool, wins: Vec<Win>, found: HashMap<i64, Vec<Panel>> }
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
pub fn quit(_: &AppHandle) {}

/// Panels of VS Code style editors, their chat boxes, and browser DevTools.
fn is_panel(class: &str) -> bool {
    class.split_whitespace().any(|c| matches!(c, "split-view-view" | "composite" | "tabs-and-actions-container" | "shadow-split-widget-contents" | "tabbed-pane-content") || c.starts_with("inputContainer"))
}

struct Seen { e: IUIAutomationElement, id: String, at: Rect }

struct Uia { auto: IUIAutomation, cache: IUIAutomationCacheRequest, wanted: IUIAutomationCondition }

impl Uia {
    unsafe fn new() -> Result<Self> {
        unsafe {
            let auto: IUIAutomation = CoCreateInstance(&CUIAutomation8, None, CLSCTX_INPROC_SERVER)?;
            if let Ok(a) = auto.cast::<IUIAutomation2>() { let _ = a.SetConnectionTimeout(600); let _ = a.SetTransactionTimeout(1500); }
            let cache = auto.CreateCacheRequest()?;
            for p in [UIA_BoundingRectanglePropertyId, UIA_ControlTypePropertyId, UIA_ClassNamePropertyId, UIA_IsOffscreenPropertyId] { cache.AddProperty(p)? }
            // only containers and bars can be panels, which leaves out the thousands of texts and buttons of a page
            let kinds = [UIA_PaneControlTypeId, UIA_GroupControlTypeId, UIA_CustomControlTypeId, UIA_TabControlTypeId, UIA_ToolBarControlTypeId, UIA_StatusBarControlTypeId];
            let list = kinds.iter().map(|k| auto.CreatePropertyCondition(UIA_ControlTypePropertyId, &VARIANT::from(k.0)).map(Some)).collect::<Result<Vec<_>>>()?;
            let wanted = auto.CreateOrConditionFromNativeArray(&list)?;
            Ok(Self { auto, cache, wanted })
        }
    }

    /// Every panel edge in one window; None if the app did not answer. `k` is pixels per point.
    unsafe fn search(&self, window: i64, at: Rect, k: f64, log: bool) -> Option<Vec<Seen>> {
        unsafe {
            let root = self.auto.ElementFromHandle(HWND(window as usize as _)).ok()?;
            let all = root.FindAllBuildCache(TreeScope_Descendants, &self.wanted, &self.cache).ok()?;
            let (mut out, mut text) = (Vec::<Seen>::new(), String::new());
            for i in 0..all.Length().ok()?.min(5000) {
                let Ok(e) = all.GetElement(i) else { continue };
                if e.CachedIsOffscreen().is_ok_and(|v| v.as_bool()) { continue }
                let Ok(r) = e.CachedBoundingRectangle() else { continue };
                let r = points(r, k);
                if r.w < 160.0 || r.h < 20.0 { continue }
                let kind = e.CachedControlType().unwrap_or_default();
                let class = e.CachedClassName().map(|c| c.to_string()).unwrap_or_default();
                let bar = [UIA_TabControlTypeId, UIA_ToolBarControlTypeId, UIA_StatusBarControlTypeId].contains(&kind);
                let hit = bar || is_panel(&class);
                if log { text += &format!("{} type {} y {} x {} w {} h {} class {class}\n", if hit { "*" } else { " " }, kind.0, r.y, r.x, r.w, r.h) }
                // the window's own top edge is already known, and a panel must really be inside
                if hit && r.y > at.y + 30.0 && r.y < at.y + at.h - 20.0 && r.x > at.x - 4.0 && r.x + r.w < at.x + at.w + 4.0 { out.push(Seen { id: id(&e)?, e, at: r }) }
            }
            if log { use std::io::Write; if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(std::env::temp_dir().join("desktop-pet-panels.txt")) { let _ = writeln!(f, "window {}x{} at {},{}\n{text}", at.w, at.h, at.x, at.y); } }
            // nested boxes share their top edge: keep the highest and widest of each group
            out.sort_by(|a, b| a.at.y.total_cmp(&b.at.y).then(b.at.w.total_cmp(&a.at.w)));
            let mut keep: Vec<Seen> = Vec::new();
            for s in out { if !keep.iter().any(|k| s.at.y - k.at.y < 40.0 && s.at.x >= k.at.x - 4.0 && s.at.x + s.at.w <= k.at.x + k.at.w + 4.0) { keep.push(s) } }
            Some(keep)
        }
    }
}

fn points(r: RECT, k: f64) -> Rect { Rect { x: r.left as f64 / k, y: r.top as f64 / k, w: (r.right - r.left) as f64 / k, h: (r.bottom - r.top) as f64 / k } }

/// Stays the same while a panel is moved or resized, so he stays on it.
unsafe fn id(e: &IUIAutomationElement) -> Option<String> {
    unsafe {
        let a: *mut SAFEARRAY = e.GetRuntimeId().ok()?;
        let mut data = std::ptr::null_mut();
        let mut hash = DefaultHasher::new();
        let n = SafeArrayGetUBound(a, 1).ok()? + 1;
        if SafeArrayAccessData(a, &mut data).is_ok() { std::slice::from_raw_parts(data as *const i32, n.max(0) as usize).hash(&mut hash); let _ = SafeArrayUnaccessData(a); }
        let _ = SafeArrayDestroy(a);
        Some(format!("{:x}", hash.finish()))
    }
}

/// The window list is in points; this is how many pixels make one, read from the window itself.
fn scale(w: &Win) -> Option<f64> {
    let mut r = RECT::default();
    unsafe { DwmGetWindowAttribute(HWND(w.id as usize as _), DWMWA_EXTENDED_FRAME_BOUNDS, &mut r as *mut RECT as _, size_of::<RECT>() as u32).ok()? }
    (w.w > 0.0 && r.right > r.left).then(|| (r.right - r.left) as f64 / w.w)
}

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
    let log = std::env::var_os("DESKTOP_PET_LOG_PANELS").is_some();
    let uia = unsafe { let _ = CoInitializeEx(None, COINIT_MULTITHREADED); Uia::new() };
    let Ok(uia) = uia else { return };
    let (mut seen, mut next) = (HashMap::<i64, Vec<Seen>>::new(), HashMap::<i64, Instant>::new());
    loop {
        let (on, wins) = { let s = state.0.lock().unwrap(); (s.on && s.awake, s.wins.clone()) };
        if !on {
            seen.clear(); next.clear(); state.0.lock().unwrap().found.clear();
            std::thread::sleep(Duration::from_millis(500));
            continue;
        }
        let (near, fast, _) = *handle.state::<Watch>().0.lock().unwrap();
        let here = under(&wins, near);
        seen.retain(|id, _| here.iter().any(|w| w.id == *id));
        for w in &here {
            let Some(k) = scale(w) else { continue };
            // quick look: did the known panels move, or go away?
            let mut lost = false;
            if let Some(list) = seen.get_mut(&w.id) {
                for s in list.iter_mut() { match unsafe { s.e.CurrentBoundingRectangle() }.map(|r| points(r, k)) { Ok(r) if r.w >= 60.0 && r.h >= 10.0 => s.at = r, _ => lost = true } }
            }
            // full look: once in a while, and whenever something is gone
            if lost || next.get(&w.id).is_none_or(|t| Instant::now() >= *t) {
                if let Some(list) = unsafe { uia.search(w.id, Rect { x: w.x, y: w.y, w: w.w, h: w.h }, k, log) } { seen.insert(w.id, list); }
                let few = seen.get(&w.id).is_none_or(|l| l.is_empty());
                next.insert(w.id, Instant::now() + Duration::from_millis(if few { 700 } else { 1500 }));
            }
        }
        next.retain(|id, _| here.iter().any(|w| w.id == *id));
        state.0.lock().unwrap().found = here.iter().filter_map(|w| Some((w.id, seen.get(&w.id)?.iter().map(|p| Panel { id: p.id.clone(), x: p.at.x - w.x, y: p.at.y - w.y, w: p.at.w }).collect()))).collect();
        std::thread::sleep(Duration::from_millis(if fast { 50 } else { 250 }));
    }
}

/// The option in the settings window.
#[tauri::command]
pub fn sit_on_panels(state: State<Panels>, on: bool) { state.0.lock().unwrap().on = on }
/// Windows needs no permission for this.
#[tauri::command]
pub fn panels_allowed(_ask: bool) -> bool { true }
