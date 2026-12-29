//! Open windows and the mouse on macOS, in screen points.
use crate::desktop::{Cursor, Win};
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
#[link(name = "CoreGraphics", kind = "framework")]
extern "C" { fn CGEventSourceButtonState(state: i32, button: u32) -> bool; }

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

pub fn cursor() -> Option<Cursor> {
    let e = CGEvent::new(CGEventSource::new(CGEventSourceStateID::CombinedSessionState).ok()?).ok()?;
    let p = e.location();
    Some(Cursor { x: p.x, y: p.y, down: unsafe { CGEventSourceButtonState(0, 0) } })
}
