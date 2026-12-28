//! What the panda needs to know about the Mac: screens, open windows and the mouse.
//! All positions are screen points with (0, 0) at the top left of the main screen.
use core_foundation::{
    base::{CFType, TCFType},
    dictionary::CFDictionary,
    number::CFNumber,
    string::CFString,
};
use core_graphics::{
    event::CGEvent,
    event_source::{CGEventSource, CGEventSourceStateID},
    geometry::CGRect,
    window::{copy_window_info, kCGNullWindowID, kCGWindowListExcludeDesktopElements, kCGWindowListOptionOnScreenOnly},
};
use crate::panels::{Panel, Panels};
use serde::{Deserialize, Serialize};
use std::{sync::Mutex, time::{Duration, Instant, SystemTime}};
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, State, WebviewWindow};

#[derive(Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub struct Rect { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }

#[derive(Clone, PartialEq, Serialize)]
struct Screen { x: f64, y: f64, w: f64, h: f64, floor: f64 }

#[derive(Clone, PartialEq, Serialize)]
pub struct Win { pub id: i64, pub x: f64, pub y: f64, pub w: f64, pub h: f64, pub panels: Vec<Panel>, #[serde(skip)] pub pid: i32, #[serde(skip)] pub owner: String }

#[derive(Clone, PartialEq, Serialize)]
struct World { screens: Vec<Screen>, windows: Vec<Win> }

#[derive(Clone, Copy, PartialEq, Serialize)]
struct Cursor { x: f64, y: f64, down: bool }

/// Where the panda is, and whether he needs quick updates (held, or standing on a window), and whether the bamboo cursor is on.
#[derive(Default)]
pub struct Watch(pub Mutex<(Rect, bool, bool)>);

/// When he comes back by himself. Wall-clock time, so it is right after the Mac has been asleep.
#[derive(Default)]
pub struct Back(Mutex<Option<SystemTime>>);

#[link(name = "CoreGraphics", kind = "framework")]
extern "C" { fn CGEventSourceButtonState(state: i32, button: u32) -> bool; }

fn pet(app: &AppHandle) -> Option<WebviewWindow> { app.get_webview_window("pet") }

fn screens(win: &WebviewWindow) -> Vec<Screen> {
    let mut list: Vec<Screen> = win.available_monitors().unwrap_or_default().iter().map(|m| {
        let (k, a) = (m.scale_factor(), m.work_area());
        let (x, y) = (m.position().x as f64 / k, m.position().y as f64 / k);
        Screen { x, y, w: m.size().width as f64 / k, h: m.size().height as f64 / k, floor: (a.position.y as f64 + a.size.height as f64) / k }
    }).collect();
    list.sort_by_key(|s| (s.x != 0.0 || s.y != 0.0, s.x as i64)); // main screen first
    list
}

/// Ordinary app windows, front to back. Only positions are read, never window titles or contents, so macOS asks for no permission.
pub fn windows() -> Vec<Win> {
    let me = std::process::id() as i64;
    let Some(list) = copy_window_info(kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID) else { return vec![] };
    list.iter().filter_map(|item| {
        let d: CFDictionary<CFString, CFType> = unsafe { CFDictionary::wrap_under_get_rule(*item as _) };
        let get = |k: &'static str| d.find(CFString::from_static_string(k));
        let num = |k| get(k).and_then(|v| v.downcast::<CFNumber>()).and_then(|n| n.to_f64());
        let pid = num("kCGWindowOwnerPID")? as i64;
        if num("kCGWindowLayer")? != 0.0 || pid == me || num("kCGWindowAlpha")? < 0.05 { return None }
        let bounds = get("kCGWindowBounds")?;
        let r = CGRect::from_dict_representation(&unsafe { CFDictionary::wrap_under_get_rule(bounds.as_CFTypeRef() as _) })?;
        (r.size.width >= 60.0 && r.size.height >= 60.0).then(|| Win { id: num("kCGWindowNumber").unwrap_or(0.0) as i64, x: r.origin.x, y: r.origin.y, w: r.size.width, h: r.size.height,
            panels: vec![], pid: pid as i32, owner: get("kCGWindowOwnerName").and_then(|v| v.downcast::<CFString>()).map(|s| s.to_string()).unwrap_or_default() })
    }).collect()
}

fn cursor() -> Option<Cursor> {
    let e = CGEvent::new(CGEventSource::new(CGEventSourceStateID::CombinedSessionState).ok()?).ok()?;
    let p = e.location();
    Some(Cursor { x: p.x, y: p.y, down: unsafe { CGEventSourceButtonState(0, 0) } })
}

/// Follows the desktop in the background: quickly near the panda, slowly otherwise.
fn follow(app: AppHandle) {
    let (mut world, mut mouse, mut next, mut next_screens) = (None::<World>, None::<Cursor>, Instant::now(), Instant::now());
    let mut list = Vec::new();
    let (mut shown, mut next_shown) = (true, Instant::now());
    loop {
        let (near, fast, lure) = *app.state::<Watch>().0.lock().unwrap();
        let Some(win) = pet(&app) else { return };
        if Instant::now() >= next_shown { next_shown = Instant::now() + Duration::from_millis(500); shown = win.is_visible().unwrap_or(false) }
        if !shown && world.is_some() {
            app.state::<Panels>().rest();
            let due = app.state::<Back>().0.lock().unwrap().is_some_and(|t| SystemTime::now() >= t);
            if due { call(&app, "come") }
            next_shown = Instant::now();
            std::thread::sleep(Duration::from_millis(500));
            continue;
        }
        let now = cursor();
        let close = now.is_some_and(|c| c.x > near.x && c.x < near.x + near.w && c.y > near.y && c.y < near.y + near.h);
        if now != mouse { mouse = now; if let Some(c) = now { let _ = win.emit("cursor", c); } }
        let t = Instant::now();
        if t >= next_screens { next_screens = t + Duration::from_secs(2); list = screens(&win) }
        if t >= next {
            next = t + Duration::from_millis(if fast { 30 } else { 250 });
            let mut w = World { screens: list.clone(), windows: windows() };
            app.state::<Panels>().attach(&mut w.windows);
            if world.as_ref() != Some(&w) { let _ = win.emit("world", &w); world = Some(w) }
        }
        std::thread::sleep(Duration::from_millis(if fast || close || lure { 14 } else { 70 }));
    }
}

/// Shows the overlay and tells the panda what is wanted from him.
pub fn call(app: &AppHandle, what: &str) {
    *app.state::<Back>().0.lock().unwrap() = None;
    if let Some(w) = pet(app) { let _ = w.show(); let _ = w.emit("action", what); }
}

#[tauri::command]
pub fn call_panda(app: AppHandle) { call(&app, "come") }

/// He has left: hide the overlay, and wake it up again after `seconds` (never, if there are none).
#[tauri::command]
pub fn go_away(app: AppHandle, seconds: Option<f64>) {
    *app.state::<Back>().0.lock().unwrap() = seconds.map(|s| SystemTime::now() + Duration::from_secs_f64(s.clamp(1.0, 1e6)));
    if let Some(w) = pet(&app) { let _ = w.hide(); }
}

#[tauri::command]
pub fn desktop_ready(app: AppHandle) {
    static ONCE: std::sync::Once = std::sync::Once::new();
    let mut first = false;
    ONCE.call_once(|| first = true);
    if first { let a = app.clone(); std::thread::spawn(move || follow(a)); let a = app.clone(); std::thread::spawn(move || crate::panels::follow(a)); }
    else if let Some(w) = pet(&app) { let _ = w.emit("world", World { screens: screens(&w), windows: windows() }); } // page was reloaded
}

#[tauri::command]
pub fn watch(state: State<Watch>, rect: Rect, fast: bool, lure: bool) { *state.0.lock().unwrap() = (rect, fast, lure) }

/// The mouse goes through the overlay unless it is on the panda himself.
#[tauri::command]
pub fn set_solid(app: AppHandle, on: bool) { if let Some(w) = pet(&app) { let _ = w.set_ignore_cursor_events(!on); } }

/// Covers one screen at a time: macOS does not draw a window across two screens.
#[tauri::command]
pub fn place_overlay(app: AppHandle, x: f64, y: f64, w: f64, h: f64) -> Result<(), String> {
    let win = pet(&app).ok_or("no window")?;
    win.set_position(LogicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    win.set_size(LogicalSize::new(w, h)).map_err(|e| e.to_string())?;
    win.set_position(LogicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    static ONCE: std::sync::Once = std::sync::Once::new();
    ONCE.call_once(|| { let _ = win.show(); });
    Ok(())
}
