#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod desktop;
#[cfg_attr(windows, path = "panels_windows.rs")]
#[cfg_attr(not(any(target_os = "macos", windows)), path = "panels_none.rs")]
mod panels;
mod tray;

use tauri::{Manager, WindowEvent};

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .manage(desktop::Watch::default())
        .manage(desktop::Back::default())
        .manage(panels::Panels::default())
        .invoke_handler(tauri::generate_handler![
            desktop::desktop_ready, desktop::watch, desktop::set_solid, desktop::overlays, desktop::do_action, desktop::go_away, desktop::call_panda, tray::pet_menu, panels::sit_on_panels, panels::panels_allowed,
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory); // lives in the menu bar, not in the Dock
            let pet = app.get_webview_window("pet").expect("pet window");
            pet.set_ignore_cursor_events(true)?;
            pet.set_visible_on_all_workspaces(true)?;
            tray::create_tray(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event { api.prevent_close(); let _ = window.hide(); }
        })
        .build(tauri::generate_context!())
        .expect("failed to run Panda")
        .run(|app, event| if let tauri::RunEvent::Exit = event { panels::quit(app) });
}
