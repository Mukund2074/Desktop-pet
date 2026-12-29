//! Sitting on panels inside other apps needs the macOS Accessibility interface; elsewhere there are none.
use crate::desktop::Win;
use serde::Serialize;
use tauri::AppHandle;

#[derive(Clone, PartialEq, Serialize)]
pub struct Panel { id: String, x: f64, y: f64, w: f64 }

#[derive(Default)]
pub struct Panels;
impl Panels {
    pub fn attach(&self, _: &mut [Win]) {}
    pub fn rest(&self) {}
}

pub fn follow(_: AppHandle) {}
pub fn quit(_: &AppHandle) {}

#[tauri::command]
pub fn sit_on_panels(_on: bool) {}
#[tauri::command]
pub fn panels_allowed(_ask: bool) -> bool { true }
