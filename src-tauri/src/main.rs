// Evita abrir um console extra no Windows em release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    gilnotes_lib::apply_linux_compat_mode();
    gilnotes_lib::run()
}
