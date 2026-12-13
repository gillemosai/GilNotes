//! GilNotes: núcleo em Rust.
//!
//! Cada nota é uma janela própria. As notas ficam em arquivos JSON na pasta
//! de dados do app e as imagens coladas ficam em arquivos separados, para a
//! nota não carregar imagens gigantes em base64.

mod settings;
mod store;

use settings::Settings;
use store::{now, sort_by_usage, Note, Store};
use tauri::{
    AppHandle, Emitter, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

pub use settings::apply_linux_compat_mode;

fn note_label(id: &str) -> String {
    format!("note-{id}")
}

/// Abre (ou traz para frente) a janela de uma nota.
fn open_note_window(app: &AppHandle, note: &Note) -> tauri::Result<()> {
    let label = note_label(&note.id);
    if let Some(win) = app.get_webview_window(&label) {
        win.show()?;
        win.set_focus()?;
        return Ok(());
    }
    let settings = app.state::<Store>().settings();
    let url = WebviewUrl::App(format!("index.html?note={}", note.id).into());
    let mut builder = WebviewWindowBuilder::new(app, &label, url)
        .title("GilNotes")
        .inner_size(note.width, note.height)
        .min_inner_size(180.0, 120.0)
        .decorations(false)
        .skip_taskbar(settings.hide_from_taskbar)
        .always_on_top(note.always_on_top);
    // Em GNOME no Wayland a posição é ignorada pelo compositor (limite do
    // próprio GNOME). No Windows, X11 e modo compatibilidade ela funciona.
    if let (Some(x), Some(y)) = (note.x, note.y) {
        builder = builder.position(x, y);
    }
    builder.build()?;
    Ok(())
}

fn open_settings_window(app: &AppHandle) -> tauri::Result<()> {
    if let Some(win) = app.get_webview_window("settings") {
        win.show()?;
        win.set_focus()?;
        return Ok(());
    }
    WebviewWindowBuilder::new(app, "settings", WebviewUrl::App("index.html?view=settings".into()))
        .title("GilNotes · Configurações")
        .inner_size(520.0, 720.0)
        .build()?;
    Ok(())
}

fn open_notes_list_window(app: &AppHandle) -> tauri::Result<()> {
    if let Some(win) = app.get_webview_window("notes-list") {
        win.show()?;
        win.set_focus()?;
        return Ok(());
    }
    WebviewWindowBuilder::new(app, "notes-list", WebviewUrl::App("index.html?view=list".into()))
        .title("GilNotes · Notas")
        .inner_size(340.0, 560.0)
        .min_inner_size(280.0, 300.0)
        .build()?;
    Ok(())
}

/// Avisa a lista de notas para se atualizar.
fn notify_notes_changed(app: &AppHandle) {
    let _ = app.emit("notes-changed", ());
}

fn create_and_open_note(app: &AppHandle) -> Result<Note, String> {
    let store = app.state::<Store>();
    let note = store.create_note().map_err(|e| e.to_string())?;
    open_note_window(app, &note).map_err(|e| e.to_string())?;
    notify_notes_changed(app);
    Ok(note)
}

fn show_all_notes(app: &AppHandle) {
    let store = app.state::<Store>();
    for mut note in store.list_notes() {
        if !note.open {
            note.open = true;
            let _ = store.save_note(&note);
        }
        let _ = open_note_window(app, &note);
    }
}

/// Reabre as notas que estavam abertas quando o app foi fechado.
/// Devolve quantas abriu.
fn restore_open_notes(app: &AppHandle) -> usize {
    let store = app.state::<Store>();
    store
        .list_notes()
        .iter()
        .filter(|n| n.open)
        .filter(|n| open_note_window(app, n).is_ok())
        .count()
}

// ---------- Comandos chamados pela interface ----------

#[tauri::command]
fn get_note(store: tauri::State<Store>, id: String) -> Result<Note, String> {
    store.get_note(&id).ok_or_else(|| "nota não encontrada".into())
}

#[tauri::command]
fn save_note(app: AppHandle, store: tauri::State<Store>, mut note: Note) -> Result<(), String> {
    // A janela guarda uma cópia antiga do uso: vale o que está no disco,
    // e editar o conteúdo conta como uso.
    if let Some(old) = store.get_note(&note.id) {
        // Notas antigas (sem uso gravado) fixam a data de agora em diante,
        // para mover ou redimensionar a janela não mudar a ordem da lista.
        let previous = if old.last_used_at == 0 { old.updated_at } else { old.last_used_at };
        note.last_used_at = if old.content != note.content { now() } else { previous };
    }
    store.save_note(&note).map_err(|e| e.to_string())?;
    notify_notes_changed(&app);
    Ok(())
}

/// Todas as notas, da usada mais recentemente para a mais antiga.
#[tauri::command]
fn list_notes(store: tauri::State<Store>) -> Vec<Note> {
    let mut notes = store.list_notes();
    sort_by_usage(&mut notes);
    notes
}

/// Abre (ou traz para frente) a nota e a leva para o topo da lista.
#[tauri::command]
fn open_note(app: AppHandle, store: tauri::State<Store>, id: String) -> Result<(), String> {
    let mut note = store.get_note(&id).ok_or("nota não encontrada")?;
    note.open = true;
    note.last_used_at = now();
    store.save_note(&note).map_err(|e| e.to_string())?;
    open_note_window(&app, &note).map_err(|e| e.to_string())?;
    notify_notes_changed(&app);
    Ok(())
}

#[tauri::command]
fn open_notes_list(app: AppHandle) -> Result<(), String> {
    open_notes_list_window(&app).map_err(|e| e.to_string())
}

#[tauri::command]
fn new_note(app: AppHandle) -> Result<Note, String> {
    create_and_open_note(&app)
}

/// Fecha a janela, mas guarda a nota (reabre pelo ícone da bandeja).
#[tauri::command]
fn hide_note(app: AppHandle, store: tauri::State<Store>, id: String) -> Result<(), String> {
    if let Some(mut note) = store.get_note(&id) {
        note.open = false;
        store.save_note(&note).map_err(|e| e.to_string())?;
    }
    if let Some(win) = app.get_webview_window(&note_label(&id)) {
        win.close().map_err(|e| e.to_string())?;
    }
    notify_notes_changed(&app);
    Ok(())
}

#[tauri::command]
fn delete_note(app: AppHandle, store: tauri::State<Store>, id: String) -> Result<(), String> {
    store.delete_note(&id).map_err(|e| e.to_string())?;
    if let Some(win) = app.get_webview_window(&note_label(&id)) {
        win.close().map_err(|e| e.to_string())?;
    }
    notify_notes_changed(&app);
    Ok(())
}

#[tauri::command]
fn set_always_on_top(app: AppHandle, store: tauri::State<Store>, id: String, value: bool) -> Result<(), String> {
    if let Some(mut note) = store.get_note(&id) {
        note.always_on_top = value;
        store.save_note(&note).map_err(|e| e.to_string())?;
    }
    if let Some(win) = app.get_webview_window(&note_label(&id)) {
        win.set_always_on_top(value).map_err(|e| e.to_string())?;
    }
    notify_notes_changed(&app);
    Ok(())
}

/// Salva uma imagem colada e devolve o nome do arquivo.
#[tauri::command]
fn save_image(store: tauri::State<Store>, bytes: Vec<u8>, ext: String) -> Result<String, String> {
    store.save_image(&bytes, &ext).map_err(|e| e.to_string())
}

#[tauri::command]
fn images_dir(store: tauri::State<Store>) -> String {
    store.images_dir().to_string_lossy().into_owned()
}

#[tauri::command]
fn get_settings(store: tauri::State<Store>) -> Settings {
    store.settings()
}

#[tauri::command]
fn save_settings(app: AppHandle, store: tauri::State<Store>, settings: Settings) -> Result<(), String> {
    store.save_settings(&settings).map_err(|e| e.to_string())?;
    // Avisa todas as notas para aplicarem as novas preferências.
    app.emit("settings-changed", &settings).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_settings(app: AppHandle) -> Result<(), String> {
    open_settings_window(&app).map_err(|e| e.to_string())
}

#[tauri::command]
fn session_info() -> serde_json::Value {
    serde_json::json!({
        "os": std::env::consts::OS,
        "wayland": std::env::var("WAYLAND_DISPLAY").is_ok(),
        "compat": settings::compat_mode_active(),
        "desktop": std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default(),
    })
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let new_i = MenuItem::with_id(app, "new", "Nova nota", true, None::<&str>)?;
    let list_i = MenuItem::with_id(app, "list", "Todas as notas", true, None::<&str>)?;
    let show_i = MenuItem::with_id(app, "show", "Abrir todas na tela", true, None::<&str>)?;
    let settings_i = MenuItem::with_id(app, "settings", "Configurações", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_i = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&new_i, &list_i, &show_i, &settings_i, &sep, &quit_i])?;

    let mut tray = TrayIconBuilder::with_id("gilnotes")
        .tooltip("GilNotes")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                let _ = open_notes_list_window(tray.app_handle());
            }
        })
        .on_menu_event(|app, event| match event.id.as_ref() {
            "new" => {
                let _ = create_and_open_note(app);
            }
            "list" => {
                let _ = open_notes_list_window(app);
            }
            "show" => show_all_notes(app),
            "settings" => {
                let _ = open_settings_window(app);
            }
            "quit" => app.exit(0),
            _ => {}
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Abrir o app de novo mostra a lista de notas.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            let _ = open_notes_list_window(app);
        }))
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            let config_dir = app.path().app_config_dir()?;
            let store = Store::new(data_dir, config_dir)?;
            app.manage(store);

            build_tray(app.handle())?;

            // Reabre as notas que estavam na tela; sem nenhuma, mostra a lista.
            if restore_open_notes(app.handle()) == 0 {
                if app.state::<Store>().list_notes().is_empty() {
                    create_and_open_note(app.handle())?;
                } else {
                    open_notes_list_window(app.handle())?;
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_note,
            save_note,
            new_note,
            list_notes,
            open_note,
            open_notes_list,
            hide_note,
            delete_note,
            set_always_on_top,
            save_image,
            images_dir,
            get_settings,
            save_settings,
            open_settings,
            session_info,
        ])
        .build(tauri::generate_context!())
        .expect("erro ao iniciar o GilNotes")
        .run(|_app, event| {
            // Fechar a última nota não encerra o app: ele fica na bandeja.
            if let RunEvent::ExitRequested { code: None, api, .. } = event {
                api.prevent_exit();
            }
        });
}
