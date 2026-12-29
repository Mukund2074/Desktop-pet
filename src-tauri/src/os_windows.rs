//! Open windows and the mouse on Windows, in screen pixels.
//! Only positions and window classes are read, never titles or contents.
use crate::desktop::{Cursor, Win};
use windows_sys::{
    core::BOOL,
    Win32::{
        Foundation::{HWND, LPARAM, POINT, RECT},
        Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS},
        UI::{
            Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON},
            WindowsAndMessaging::{EnumWindows, GetClassNameW, GetCursorPos, GetSystemMetrics, GetWindowLongW, GetWindowThreadProcessId, IsIconic, IsWindowVisible, GWL_EXSTYLE, SM_SWAPBUTTON, WS_EX_TOOLWINDOW},
        },
    },
};

/// Ordinary app windows, front to back (the order Windows lists them in).
pub fn windows() -> Vec<Win> {
    let mut list: Vec<Win> = Vec::new();
    unsafe { EnumWindows(Some(add), &mut list as *mut Vec<Win> as LPARAM) };
    list
}

unsafe extern "system" fn add(window: HWND, list: LPARAM) -> BOOL {
    if let Some(w) = unsafe { look(window) } { unsafe { (*(list as *mut Vec<Win>)).push(w) } }
    1 // keep going
}

unsafe fn look(window: HWND) -> Option<Win> {
    unsafe {
        if IsWindowVisible(window) == 0 || IsIconic(window) != 0 || GetWindowLongW(window, GWL_EXSTYLE) as u32 & WS_EX_TOOLWINDOW != 0 { return None }
        let mut pid = 0;
        GetWindowThreadProcessId(window, &mut pid);
        if pid == std::process::id() { return None }
        // hidden store apps and windows on other virtual desktops are "cloaked"
        let mut cloaked = 0u32;
        DwmGetWindowAttribute(window, DWMWA_CLOAKED as u32, &mut cloaked as *mut u32 as _, 4);
        if cloaked != 0 { return None }
        let mut class = [0u16; 64];
        let n = GetClassNameW(window, class.as_mut_ptr(), class.len() as i32).max(0) as usize;
        // the desktop and the taskbar are not places to sit
        if matches!(String::from_utf16_lossy(&class[..n]).as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd") { return None }
        // the visible frame, without the invisible resize border around it
        let mut r: RECT = std::mem::zeroed();
        if DwmGetWindowAttribute(window, DWMWA_EXTENDED_FRAME_BOUNDS as u32, &mut r as *mut RECT as _, size_of::<RECT>() as u32) != 0 { return None }
        let (w, h) = ((r.right - r.left) as f64, (r.bottom - r.top) as f64);
        (w >= 60.0 && h >= 60.0).then(|| Win { id: window as i64, x: r.left as f64, y: r.top as f64, w, h, panels: vec![], pid: pid as i32, owner: String::new() })
    }
}

pub fn cursor() -> Option<Cursor> {
    unsafe {
        let mut p = POINT { x: 0, y: 0 };
        if GetCursorPos(&mut p) == 0 { return None }
        let button = if GetSystemMetrics(SM_SWAPBUTTON) != 0 { VK_RBUTTON } else { VK_LBUTTON };
        Some(Cursor { x: p.x as f64, y: p.y as f64, down: GetAsyncKeyState(button as i32) < 0 })
    }
}
