//! Armazenamento local: uma nota por arquivo JSON e imagens em arquivos.

use crate::settings::Settings;
use serde::{Deserialize, Serialize};
use std::{
    fs, io,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    /// Conteúdo do editor (JSON do TipTap).
    pub content: serde_json::Value,
    pub color: String,
    pub x: Option<f64>,
    pub y: Option<f64>,
    pub width: f64,
    pub height: f64,
    pub always_on_top: bool,
    pub open: bool,
    pub created_at: u64,
    pub updated_at: u64,
    /// Último uso (criar, abrir pela lista ou editar). 0 = nota antiga.
    pub last_used_at: u64,
}

impl Default for Note {
    fn default() -> Self {
        Self {
            id: String::new(),
            content: serde_json::Value::Null,
            color: "#fff3a3".into(),
            x: None,
            y: None,
            width: 300.0,
            height: 300.0,
            always_on_top: false,
            open: true,
            created_at: 0,
            updated_at: 0,
            last_used_at: 0,
        }
    }
}

/// True quando o JSON do TipTap tem algum texto (fora espaços) ou imagem.
fn json_has_content(v: &serde_json::Value) -> bool {
    match v {
        serde_json::Value::Object(map) => {
            if map.get("type").and_then(|t| t.as_str()) == Some("image") {
                return true;
            }
            if map.get("text").and_then(|t| t.as_str()).is_some_and(|t| !t.trim().is_empty()) {
                return true;
            }
            map.get("content").is_some_and(json_has_content)
        }
        serde_json::Value::Array(items) => items.iter().any(json_has_content),
        _ => false,
    }
}

/// Nota com algo escrito ou colado (notas em branco não contam).
#[allow(dead_code)]
pub fn has_content(note: &Note) -> bool {
    json_has_content(&note.content)
}

pub fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

impl Note {
    /// Chave de ordenação da lista: último uso, ou a edição para notas antigas.
    pub fn usage_key(&self) -> u64 {
        if self.last_used_at == 0 { self.updated_at } else { self.last_used_at }
    }
}

/// Ordena da nota usada mais recentemente para a mais antiga.
pub fn sort_by_usage(notes: &mut [Note]) {
    notes.sort_by(|a, b| b.usage_key().cmp(&a.usage_key()));
}

/// Só aceita ids gerados pelo app (evita caminhos como "../").
fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

pub struct Store {
    notes_dir: PathBuf,
    images_dir: PathBuf,
    settings_path: PathBuf,
    settings: Mutex<Settings>,
}

impl Store {
    pub fn new(data_dir: PathBuf, config_dir: PathBuf) -> io::Result<Self> {
        let notes_dir = data_dir.join("notes");
        let images_dir = data_dir.join("images");
        fs::create_dir_all(&notes_dir)?;
        fs::create_dir_all(&images_dir)?;
        fs::create_dir_all(&config_dir)?;
        let settings_path = config_dir.join("settings.json");
        let settings = fs::read_to_string(&settings_path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();
        Ok(Self { notes_dir, images_dir, settings_path, settings: Mutex::new(settings) })
    }

    fn note_path(&self, id: &str) -> PathBuf {
        self.notes_dir.join(format!("{id}.json"))
    }

    pub fn images_dir(&self) -> &Path {
        &self.images_dir
    }

    pub fn list_notes(&self) -> Vec<Note> {
        let mut notes: Vec<Note> = fs::read_dir(&self.notes_dir)
            .into_iter()
            .flatten()
            .flatten()
            .filter(|e| e.path().extension().is_some_and(|x| x == "json"))
            .filter_map(|e| fs::read_to_string(e.path()).ok())
            .filter_map(|s| serde_json::from_str(&s).ok())
            .collect();
        notes.sort_by_key(|n| n.created_at);
        notes
    }

    pub fn get_note(&self, id: &str) -> Option<Note> {
        if !valid_id(id) {
            return None;
        }
        let s = fs::read_to_string(self.note_path(id)).ok()?;
        serde_json::from_str(&s).ok()
    }

    pub fn create_note(&self) -> io::Result<Note> {
        let s = self.settings();
        let note = Note {
            id: uuid::Uuid::new_v4().to_string(),
            color: s.default_color,
            always_on_top: s.new_notes_on_top,
            created_at: now(),
            updated_at: now(),
            last_used_at: now(),
            ..Default::default()
        };
        self.save_note(&note)?;
        Ok(note)
    }

    /// Grava em arquivo temporário e renomeia, para não corromper a nota
    /// se o computador desligar no meio da escrita.
    pub fn save_note(&self, note: &Note) -> io::Result<()> {
        if !valid_id(&note.id) {
            return Err(io::Error::new(io::ErrorKind::InvalidInput, "id inválido"));
        }
        let mut note = note.clone();
        note.updated_at = now();
        let path = self.note_path(&note.id);
        let tmp = path.with_extension("json.tmp");
        fs::write(&tmp, serde_json::to_vec_pretty(&note)?)?;
        fs::rename(tmp, path)
    }

    pub fn delete_note(&self, id: &str) -> io::Result<()> {
        if !valid_id(id) {
            return Err(io::Error::new(io::ErrorKind::InvalidInput, "id inválido"));
        }
        // Remove também as imagens usadas só por esta nota.
        if let Some(note) = self.get_note(id) {
            let mut files = Vec::new();
            collect_image_files(&note.content, &mut files);
            for f in files {
                if valid_image_name(&f) {
                    let _ = fs::remove_file(self.images_dir.join(f));
                }
            }
        }
        match fs::remove_file(self.note_path(id)) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
            _ => Ok(()),
        }
    }

    pub fn save_image(&self, bytes: &[u8], ext: &str) -> io::Result<String> {
        let ext = match ext.to_ascii_lowercase().as_str() {
            "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" => ext.to_ascii_lowercase(),
            _ => return Err(io::Error::new(io::ErrorKind::InvalidInput, "formato de imagem não suportado")),
        };
        let name = format!("{}.{ext}", uuid::Uuid::new_v4());
        fs::write(self.images_dir.join(&name), bytes)?;
        Ok(name)
    }

    pub fn settings(&self) -> Settings {
        self.settings.lock().map(|s| s.clone()).unwrap_or_default()
    }

    pub fn save_settings(&self, settings: &Settings) -> io::Result<()> {
        fs::write(&self.settings_path, serde_json::to_vec_pretty(settings)?)?;
        if let Ok(mut s) = self.settings.lock() {
            *s = settings.clone();
        }
        Ok(())
    }
}

fn valid_image_name(name: &str) -> bool {
    !name.is_empty() && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.') && !name.contains("..")
}

/// Procura os atributos `file` das imagens dentro do JSON do TipTap.
fn collect_image_files(value: &serde_json::Value, out: &mut Vec<String>) {
    match value {
        serde_json::Value::Object(map) => {
            if map.get("type").and_then(|t| t.as_str()) == Some("image") {
                if let Some(f) = map.get("attrs").and_then(|a| a.get("file")).and_then(|f| f.as_str()) {
                    out.push(f.to_string());
                }
            }
            for v in map.values() {
                collect_image_files(v, out);
            }
        }
        serde_json::Value::Array(arr) => arr.iter().for_each(|v| collect_image_files(v, out)),
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn note_with(content: serde_json::Value) -> Note {
        Note { content, ..Note::default() }
    }

    #[test]
    fn has_content_cases() {
        assert!(!has_content(&note_with(serde_json::Value::Null)));
        let empty = serde_json::json!({"type": "doc", "content": [{"type": "paragraph"}]});
        assert!(!has_content(&note_with(empty)));
        let text = serde_json::json!({"type": "doc", "content": [
            {"type": "paragraph", "content": [{"type": "text", "text": "oi"}]}]});
        assert!(has_content(&note_with(text)));
        let image = serde_json::json!({"type": "doc", "content": [
            {"type": "image", "attrs": {"file": "a.png"}}]});
        assert!(has_content(&note_with(image)));
        let blank = serde_json::json!({"type": "doc", "content": [
            {"type": "paragraph", "content": [{"type": "text", "text": "  \n "}]}]});
        assert!(!has_content(&note_with(blank)));
    }

    #[test]
    fn sorts_by_usage_key() {
        let mk = |id: &str, used: u64, upd: u64| Note {
            id: id.into(),
            last_used_at: used,
            updated_at: upd,
            ..Note::default()
        };
        let mut notes = vec![mk("antiga", 0, 10), mk("usada", 50, 5), mk("meio", 0, 30)];
        sort_by_usage(&mut notes);
        let ids: Vec<&str> = notes.iter().map(|n| n.id.as_str()).collect();
        assert_eq!(ids, vec!["usada", "meio", "antiga"]);
    }

    #[test]
    fn rejects_path_traversal_ids() {
        assert!(!valid_id("../etc/passwd"));
        assert!(!valid_id(""));
        assert!(valid_id("3f2b9c1e-0000-4000-8000-000000000000"));
    }

    #[test]
    fn finds_image_files_in_content() {
        let content = serde_json::json!({
            "type": "doc",
            "content": [{"type": "image", "attrs": {"file": "a.png", "width": 200}},
                        {"type": "paragraph", "content": [{"type": "text", "text": "oi"}]}]
        });
        let mut files = Vec::new();
        collect_image_files(&content, &mut files);
        assert_eq!(files, vec!["a.png"]);
    }

    #[test]
    fn note_roundtrip() {
        let dir = std::env::temp_dir().join(format!("gilnotes-test-{}", uuid::Uuid::new_v4()));
        let store = Store::new(dir.join("data"), dir.join("config")).unwrap();
        let note = store.create_note().unwrap();
        assert_eq!(store.get_note(&note.id).unwrap().id, note.id);
        store.delete_note(&note.id).unwrap();
        assert!(store.get_note(&note.id).is_none());
        let _ = fs::remove_dir_all(dir);
    }
}
