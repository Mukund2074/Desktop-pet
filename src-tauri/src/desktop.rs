//! What the panda needs to know about the computer: screens, open windows and the mouse.
//! All positions are screen points with (0, 0) at the top left of the main screen.
use crate::panels::{Panel, Panels};
use serde::{Deserialize, Serialize};
use std::{sync::Mutex, time::{Duration, Instant, SystemTime}};
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};

#[cfg_attr(target_os = "macos", path = "os_mac.rs")]
#[cfg_attr(windows, path = "os_windows.rs")]
mod os;

#[derive(Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub struct Rect { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }

#[derive(Clone, PartialEq, Serialize)]
struct Screen { x: f64, y: f64, w: f64, h: f64, floor: f64 }

#[derive(Clone, PartialEq, Serialize)]
pub struct Win { pub id: i64, pub x: f64, pub y: f64, pub w: f64, pub h: f64, pub panels: Vec<Panel>, #[serde(skip)] pub pid: i32, #[serde(skip)] pub owner: String }

#[derive(Clone, PartialEq, Serialize)]
struct World { screens: Vec<Screen>, windows: Vec<Win> }

#[derive(Clone, Copy, PartialEq, Serialize)]
pub struct Cursor { pub x: f64, pub y: f64, pub down: bool }

/// Where the panda is, and whether he needs quick updates (held, or standing on a window), and whether the bamboo cursor is on.
#[derive(Default)]
pub struct Watch(pub Mutex<(Rect, bool, bool)>);

/// When he comes back by himself. Wall-clock time, so it is right after the Mac has been asleep.
#[derive(Default)]
pub struct Back(Mutex<Option<SystemTime>>);

fn pet(app: &AppHandle) -> Option<WebviewWindow> { app.get_webview_window("pet") }

/// How many of the system's own units make one point. macOS already reports points. Windows reports pixels, so the
/// main screen's scaling is used for every screen, which keeps all positions in one consistent space.
fn unit(win: &WebviewWindow) -> f64 {
    if cfg!(windows) { win.primary_monitor().ok().flatten().map_or(1.0, |m| m.scale_factor()) } else { 1.0 }
}

#[cfg(all(test, target_os = "macos"))]
pub fn native_windows() -> Vec<Win> { os::windows() }

pub fn windows(win: &WebviewWindow) -> Vec<Win> {
    let k = unit(win);
    let mut list = os::windows();
    for w in &mut list { w.x /= k; w.y /= k; w.w /= k; w.h /= k }
    list
}

fn cursor(k: f64) -> Option<Cursor> { os::cursor().map(|c| Cursor { x: c.x / k, y: c.y / k, ..c }) }

fn screens(win: &WebviewWindow) -> Vec<Screen> {
    let mut list: Vec<Screen> = win.available_monitors().unwrap_or_default().iter().map(|m| {
        let (k, a) = (if cfg!(windows) { unit(win) } else { m.scale_factor() }, m.work_area());
        let (x, y) = (m.position().x as f64 / k, m.position().y as f64 / k);
        Screen { x, y, w: m.size().width as f64 / k, h: m.size().height as f64 / k, floor: (a.position.y as f64 + a.size.height as f64) / k }
    }).collect();
    list.sort_by_key(|s| (s.x != 0.0 || s.y != 0.0, s.x as i64)); // main screen first
    list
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
        let now = cursor(unit(&win));
        let close = now.is_some_and(|c| c.x > near.x && c.x < near.x + near.w && c.y > near.y && c.y < near.y + near.h);
        if now != mouse { mouse = now; if let Some(c) = now { let _ = win.emit("cursor", c); } }
        let t = Instant::now();
        if t >= next_screens { next_screens = t + Duration::from_secs(2); list = screens(&win) }
        if t >= next {
            next = t + Duration::from_millis(if fast { 30 } else { 250 });
            let mut w = World { screens: list.clone(), windows: windows(&win) };
            app.state::<Panels>().attach(&mut w.windows);
            if world.as_ref() != Some(&w) { let _ = win.emit("world", &w); world = Some(w) }
        }
        std::thread::sleep(Duration::from_millis(if fast || close || lure { 14 } else { 70 }));
    }
}

/// The overlays: "pet" covers the main screen and runs the panda, "pet1", "pet2"... only draw him on the others.
fn overlays_of(app: &AppHandle) -> Vec<WebviewWindow> { app.webview_windows().into_iter().filter(|(label, _)| label.starts_with("pet")).map(|(_, w)| w).collect() }

/// Shows the overlays and tells the panda what is wanted from him.
pub fn call(app: &AppHandle, what: &str) {
    *app.state::<Back>().0.lock().unwrap() = None;
    for w in overlays_of(app) { let _ = w.show(); }
    if let Some(w) = pet(app) { let _ = w.emit("action", what); }
}

#[tauri::command]
pub fn call_panda(app: AppHandle) { call(&app, "come") }

/// A button in the settings window.
#[tauri::command]
pub fn do_action(app: AppHandle, what: String) { call(&app, &what) }

/// He has left: hide the overlays, and wake him up again after `seconds` (never, if there are none).
#[tauri::command]
pub fn go_away(app: AppHandle, seconds: Option<f64>) {
    *app.state::<Back>().0.lock().unwrap() = seconds.map(|s| SystemTime::now() + Duration::from_secs_f64(s.clamp(1.0, 1e6)));
    for w in overlays_of(&app) { let _ = w.hide(); }
}

#[tauri::command]
pub fn desktop_ready(app: AppHandle) {
    static ONCE: std::sync::Once = std::sync::Once::new();
    let mut first = false;
    ONCE.call_once(|| first = true);
    if first { let a = app.clone(); std::thread::spawn(move || follow(a)); let a = app.clone(); std::thread::spawn(move || crate::panels::follow(a)); }
    else if let Some(w) = pet(&app) { let _ = w.emit("world", World { screens: screens(&w), windows: windows(&w) }); } // page was reloaded
}

#[tauri::command]
pub fn watch(state: State<Watch>, rect: Rect, fast: bool, lure: bool) { *state.0.lock().unwrap() = (rect, fast, lure) }

/// The mouse goes through an overlay unless it is on the panda himself.
#[tauri::command]
pub fn set_solid(window: WebviewWindow, on: bool) { let _ = window.set_ignore_cursor_events(!on); }

/// One overlay for every screen, because macOS does not draw a window across two screens. The main screen comes first.
/// Async, as Windows deadlocks when a window is created from a synchronous command.
#[tauri::command]
pub async fn overlays(app: AppHandle, screens: Vec<Rect>) -> Result<(), String> {
    let label = |i: usize| if i == 0 { "pet".to_string() } else { format!("pet{i}") };
    for (name, w) in app.webview_windows() {
        if name.starts_with("pet") && !(0..screens.len()).any(|i| label(i) == name) { let _ = w.destroy(); }
    }
    let shown = pet(&app).and_then(|w| w.is_visible().ok()).unwrap_or(false);
    for (i, r) in screens.iter().enumerate() {
        let win = match app.get_webview_window(&label(i)) {
            Some(w) => w,
            None => overlay(&app, &label(i), i).map_err(|e| e.to_string())?,
        };
        cover(&win, r.x, r.y, r.w, r.h).map_err(|e| e.to_string())?;
        if i > 0 && shown { let _ = win.show(); }
    }
    static ONCE: std::sync::Once = std::sync::Once::new();
    ONCE.call_once(|| for w in overlays_of(&app) { let _ = w.show(); });
    Ok(())
}

fn overlay(app: &AppHandle, label: &str, screen: usize) -> tauri::Result<WebviewWindow> {
    let w = tauri::WebviewWindowBuilder::new(app, label, tauri::WebviewUrl::App(format!("index.html?screen={screen}").into()))
        .title("Panda").transparent(true).decorations(false).shadow(false).resizable(false).always_on_top(true)
        .visible(false).skip_taskbar(true).focused(false).focusable(false).accept_first_mouse(true).build()?;
    w.set_ignore_cursor_events(true)?;
    w.set_visible_on_all_workspaces(true)?;
    Ok(w)
}

#[cfg(not(windows))]
fn cover(win: &WebviewWindow, x: f64, y: f64, w: f64, h: f64) -> tauri::Result<()> {
    let at = tauri::LogicalPosition::new(x, y);
    win.set_position(at)?;
    win.set_size(tauri::LogicalSize::new(w, h))?;
    win.set_position(at)
}

#[cfg(windows)]
fn cover(win: &WebviewWindow, x: f64, y: f64, w: f64, h: f64) -> tauri::Result<()> {
    let k = unit(win);
    let at = tauri::PhysicalPosition::new((x * k).round() as i32, (y * k).round() as i32);
    win.set_position(at)?;
    // one pixel short, so Windows does not treat the overlay as a full-screen app and silence notifications
    win.set_size(tauri::PhysicalSize::new((w * k).round() as u32, (h * k).round() as u32 - 1))?;
    win.set_position(at)?;
    // a screen with different scaling is zoomed so that one unit in the page is still one point
    let scale = win.current_monitor()?.map_or(k, |m| m.scale_factor());
    win.set_zoom(k / scale)
}
