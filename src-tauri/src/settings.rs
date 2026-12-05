//! Preferências do usuário (settings.json na pasta de configuração do app).

use serde::{Deserialize, Serialize};
use std::path::PathBuf;

const APP_ID: &str = "io.github.gillemosai.GilNotes";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    /// Cor de fundo das notas novas.
    pub default_color: String,
    pub font_family: String,
    /// Tamanho da fonte padrão, em px.
    pub font_size: u32,
    /// Largura de uma imagem colada, em % da largura da nota.
    pub image_width_percent: u32,
    /// A imagem acompanha a largura da nota quando a nota é redimensionada.
    pub images_follow_note: bool,
    pub new_notes_on_top: bool,
    pub hide_from_taskbar: bool,
    /// "system", "light" ou "dark".
    pub theme: String,
    pub show_toolbar: bool,
    /// Linux: roda via XWayland para lembrar posição e ficar no topo.
    pub linux_compat_mode: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            default_color: "#fff3a3".into(),
            font_family: "system-ui".into(),
            font_size: 15,
            image_width_percent: 100,
            images_follow_note: true,
            new_notes_on_top: false,
            hide_from_taskbar: true,
            theme: "system".into(),
            show_toolbar: true,
            linux_compat_mode: false,
        }
    }
}

/// Mesmo caminho que o Tauri usa em `app_config_dir()`, calculado antes do
/// app iniciar (o modo compatibilidade precisa ser definido antes do GTK).
fn early_config_dir() -> Option<PathBuf> {
    if cfg!(target_os = "linux") {
        let base = std::env::var_os("XDG_CONFIG_HOME")
            .map(PathBuf::from)
            .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".config")))?;
        Some(base.join(APP_ID))
    } else {
        None
    }
}

fn read_early_settings() -> Settings {
    early_config_dir()
        .and_then(|d| std::fs::read_to_string(d.join("settings.json")).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

/// No Linux com Wayland, ativa o XWayland se o usuário pediu nas
/// configurações (ou com a variável GILNOTES_COMPAT=1).
pub fn apply_linux_compat_mode() {
    if !cfg!(target_os = "linux") || std::env::var_os("WAYLAND_DISPLAY").is_none() {
        return;
    }
    let forced = std::env::var("GILNOTES_COMPAT").map(|v| v == "1").unwrap_or(false);
    if forced || read_early_settings().linux_compat_mode {
        // SAFETY: chamado no início do main, antes de qualquer outra thread.
        unsafe {
            std::env::set_var("GDK_BACKEND", "x11");
            std::env::set_var("GILNOTES_COMPAT_ACTIVE", "1");
        }
    }
}

pub fn compat_mode_active() -> bool {
    std::env::var_os("GILNOTES_COMPAT_ACTIVE").is_some()
}
