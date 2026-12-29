use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, Wry,
};

use crate::desktop;

/// The same menu for the menu bar icon and for a right click on the panda.
fn menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let item = |id: &str, text: &str| MenuItem::with_id(app, id, text, true, None::<&str>);
    let line = || PredefinedMenuItem::separator(app);
    Menu::with_items(app, &[
        &item("come", "Call Panda")?, &item("bye", "Say Goodbye")?, &line()?,
        &item("eat", "Give Bamboo")?, &item("climb", "Climb the Bamboo")?, &item("roll", "Roll Over")?, &item("sleep", "Time to Sleep")?, &item("lure", "Bamboo Cursor On/Off")?, &item("ball", "Ball On/Off")?, &item("friend", "Second Panda On/Off")?, &item("wrestle", "Wrestle")?, &item("sound", "Sounds On/Off")?,
        &line()?, &item("settings", "Settings…")?, &item("quit", "Quit")?,
    ])
}

fn act(app: &AppHandle, id: &str) {
    match id {
        "quit" => app.exit(0),
        "settings" => if let Some(w) = app.get_webview_window("settings") { let _ = w.show(); let _ = w.set_focus(); },
        "bye" | "sound" => { let _ = app.emit_to("pet", "action", id); } // nothing to do when he is already gone
        _ => desktop::call(app, id),
    }
}

#[tauri::command]
pub fn pet_menu(app: AppHandle) -> Result<(), String> {
    let w = app.get_webview_window("pet").ok_or("no window")?;
    w.popup_menu(&menu(&app).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

pub fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    TrayIconBuilder::with_id("main-tray")
        .tooltip("Panda")
        .icon(app.default_window_icon().cloned().expect("app icon"))
        .menu(&menu(app)?)
        .on_menu_event(|app, e| act(app, e.id.as_ref()))
        .build(app)?;
    Ok(())
}
