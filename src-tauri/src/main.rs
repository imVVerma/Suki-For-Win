// Prevents an extra console window from popping up on Windows in release builds!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod audio;
mod db;
mod groq;
mod injector;

use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, State, WebviewWindow, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

#[cfg(target_os = "windows")]
use windows::Win32::Foundation::HWND;
#[cfg(target_os = "windows")]
use windows::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetWindowLongW, GetWindowTextW, GetWindowThreadProcessId,
    SetWindowLongW, GWL_EXSTYLE, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
};

const KEYRING_SERVICE: &str = "com.suki.windows";
const KEYRING_USER: &str = "groq_api_key";

const DEFAULT_DONT_LOG_KEYWORDS: &[&str] = &[
    "1password", "bitwarden", "keepass", "lastpass", "dashlane",
    "bank", "chase", "wells fargo", "paypal", "vault"
];

/// Global in-memory storage for the user's Groq API key
pub struct ApiKeyStore(pub Mutex<String>);

/// Stores the last focused external application window so Suki HUD clicks never pollute context
#[derive(Clone, Debug)]
pub struct LastExternalWindow {
    pub title: String,
    pub hwnd: isize,
}

pub struct ActiveWindowStore(pub Mutex<LastExternalWindow>);

fn is_internal_window(title: &str) -> bool {
    let lower = title.trim().to_lowercase();
    if lower.is_empty() {
        return true;
    }
    lower == "suki"
        || lower.contains("suki hud")
        || lower.contains("suki — voice intelligence")
        || lower.contains("suki - voice intelligence")
        || lower.contains("suki for windows")
}

#[cfg(target_os = "windows")]
pub fn query_current_foreground_window() -> Option<(String, isize)> {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.0.is_null() {
            return None;
        }

        // Check if window belongs to Suki process
        let mut pid: u32 = 0;
        let _ = GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == std::process::id() {
            return None;
        }

        let mut buf = [0u16; 512];
        let len = GetWindowTextW(hwnd, &mut buf);
        if len > 0 {
            let title = String::from_utf16_lossy(&buf[..len as usize]).trim().to_string();
            if !title.is_empty() && !is_internal_window(&title) {
                return Some((title, hwnd.0 as isize));
            }
        }
    }
    None
}

/// Makes the Floating HUD never steal focus from VS Code / Browser when shown
#[cfg(target_os = "windows")]
fn make_window_non_activating(window: &WebviewWindow) {
    if let Ok(hwnd_raw) = window.hwnd() {
        let hwnd = HWND(hwnd_raw.0 as _);
        unsafe {
            let ex_style = GetWindowLongW(hwnd, GWL_EXSTYLE);
            SetWindowLongW(
                hwnd,
                GWL_EXSTYLE,
                ex_style | (WS_EX_NOACTIVATE.0 as i32) | (WS_EX_TOOLWINDOW.0 as i32),
            );
        }
    }
}

pub fn position_hud_window(hud_window: &WebviewWindow) {
    #[cfg(target_os = "windows")]
    make_window_non_activating(hud_window);

    let monitor = hud_window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| hud_window.primary_monitor().ok().flatten());

    if let Some(m) = monitor {
        let scale = m.scale_factor();
        let mon_pos = m.position().to_logical::<f64>(scale);
        let mon_size = m.size().to_logical::<f64>(scale);
        let hud_w = 320.0;
        let hud_h = 60.0;
        let x = mon_pos.x + (mon_size.width - hud_w) / 2.0;
        // Position comfortably above the bottom of the screen (giving ~100px clear breathing room above the taskbar)
        let y = mon_pos.y + mon_size.height - hud_h - 150.0;
        let _ = hud_window.set_position(tauri::Position::Logical(tauri::LogicalPosition { x, y }));
    }
}

/// Reads the currently focused window title, falling back to cached external window
#[tauri::command]
fn get_active_window_context(window_store: State<'_, ActiveWindowStore>) -> String {
    #[cfg(target_os = "windows")]
    if let Some((title, hwnd)) = query_current_foreground_window() {
        if let Ok(mut guard) = window_store.0.lock() {
            guard.title = title.clone();
            guard.hwnd = hwnd;
        }
        return title;
    }

    if let Ok(guard) = window_store.0.lock() {
        if !guard.title.is_empty() {
            return guard.title.clone();
        }
    }
    "Desktop".to_string()
}

#[tauri::command]
fn set_api_key(store: State<'_, ApiKeyStore>, key: String) -> Result<(), String> {
    let trimmed = key.trim().to_string();
    // 1. Securely persist in Windows Credential Manager
    if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER) {
        if trimmed.is_empty() {
            let _ = entry.delete_credential();
        } else {
            let _ = entry.set_password(&trimmed);
        }
    }
    // 2. Keep fast in-memory copy
    let mut guard = store.0.lock().map_err(|e| e.to_string())?;
    *guard = trimmed;
    Ok(())
}

#[tauri::command]
fn get_api_key(store: State<'_, ApiKeyStore>) -> Result<String, String> {
    // 1. Return in-memory copy if already populated
    if let Ok(guard) = store.0.lock() {
        if !guard.is_empty() {
            return Ok(guard.clone());
        }
    }
    // 2. Read from Windows Credential Manager
    if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER) {
        if let Ok(pw) = entry.get_password() {
            if let Ok(mut guard) = store.0.lock() {
                *guard = pw.clone();
            }
            return Ok(pw);
        }
    }
    Ok(String::new())
}

#[tauri::command]
async fn test_groq_api_key(api_key: String) -> Result<String, String> {
    let count = groq::validate_api_key(&api_key).await?;
    Ok(format!("Connected to Groq successfully ({count} models available)"))
}

#[tauri::command]
fn list_input_devices() -> Result<Vec<String>, String> {
    audio::list_input_devices()
}

#[tauri::command]
fn is_recording(recorder: State<'_, audio::AudioRecorder>) -> bool {
    recorder.is_recording()
}

fn update_tray_recording_state(app: &tauri::AppHandle, recording: bool) {
    if let Some(tray) = app.tray_by_id("suki_tray") {
        if recording {
            if let Ok(img) = tauri::image::Image::from_bytes(include_bytes!("../icons/tray-recording.png")) {
                let _ = tray.set_icon(Some(img));
            }
        } else if let Some(default_icon) = app.default_window_icon() {
            let _ = tray.set_icon(Some(default_icon.clone()));
        }
    }
}

#[tauri::command]
fn start_recording(
    app: tauri::AppHandle,
    recorder: State<'_, audio::AudioRecorder>,
    window_store: State<'_, ActiveWindowStore>,
    device_name: Option<String>,
) -> Result<(), String> {
    // Capture the active external window BEFORE HUD shows or grabs focus
    #[cfg(target_os = "windows")]
    if let Some((title, hwnd)) = query_current_foreground_window() {
        if let Ok(mut guard) = window_store.0.lock() {
            guard.title = title;
            guard.hwnd = hwnd;
        }
    }

    if let Err(e) = recorder.start(device_name) {
        if let Some(hud) = app.get_webview_window("hud") {
            position_hud_window(&hud);
            let _ = hud.show();
        }
        let _ = app.emit("hud-state", serde_json::json!({ "mode": "error", "message": e }));
        update_tray_recording_state(&app, false);
        return Err(e);
    }

    update_tray_recording_state(&app, true);

    if let Some(hud) = app.get_webview_window("hud") {
        position_hud_window(&hud);
        let _ = hud.show();
    }
    let _ = app.emit("hud-state", serde_json::json!({ "mode": "recording" }));

    // Auto-stop at 5 minutes (300 seconds) with a clear user message
    let app_handle = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(300)).await;
        if let Some(rec) = app_handle.try_state::<audio::AudioRecorder>() {
            if rec.is_recording() {
                let _ = rec.cancel();
                update_tray_recording_state(&app_handle, false);
                if let Some(hud) = app_handle.get_webview_window("hud") {
                    let _ = hud.hide();
                }
                let _ = app_handle.emit("hud-state", serde_json::json!({ "mode": "idle" }));
                let _ = app_handle.emit(
                    "hud-warning",
                    serde_json::json!({
                        "message": "Recording reached 5-minute limit and was automatically stopped."
                    }),
                );
            }
        }
    });

    Ok(())
}

#[tauri::command]
fn cancel_recording(
    app: tauri::AppHandle,
    recorder: State<'_, audio::AudioRecorder>,
) -> Result<(), String> {
    let _ = recorder.cancel();
    update_tray_recording_state(&app, false);
    if let Some(hud) = app.get_webview_window("hud") {
        let _ = hud.hide();
    }
    let _ = app.emit("hud-state", serde_json::json!({ "mode": "idle" }));
    Ok(())
}


#[derive(serde::Deserialize, serde::Serialize, Clone, Debug)]
pub struct ToneProfileRule {
    pub name: String,
    pub keywords: Vec<String>,
    pub prompt_rule: String,
}

fn resolve_style_for_window(window_title: &str, rules: &[ToneProfileRule]) -> String {
    let lower_title = window_title.to_lowercase();
    for rule in rules {
        if rule.keywords.iter().any(|k| !k.trim().is_empty() && lower_title.contains(&k.to_lowercase())) {
            return format!("[Profile: {}] {}", rule.name, rule.prompt_rule);
        }
    }
    "Use clean, natural punctuation and clear formatting suited to the active window.".to_string()
}

pub const KNOWN_HALLUCINATIONS: &[&str] = &[
    "thank you",
    "thank you.",
    "thank you very much.",
    "thank you very much",
    "thank you so much.",
    "thank you so much",
    "thanks for watching",
    "thanks for watching!",
    "thanks for watching.",
    "thanks for listening",
    "thanks for listening.",
    "thank you for listening.",
    "thank you for listening",
    "please subscribe",
    "subscribe to my channel",
    "subscribe",
    "subtitles by",
    "translated by",
    "amara org",
    "you",
    "bye",
    "bye bye",
    "bye.",
    "good night",
    "the end",
    "peace",
    "see you next time",
    "see you later",
    "see you in the next video",
    "like and subscribe",
    "music",
    "applause",
    "laughter",
    "silence",
];

pub fn is_hallucinated_or_empty(text: &str) -> bool {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return true;
    }

    // Bracketed audio tags emitted by Whisper (e.g. [Music], [Applause], (Silence))
    if (trimmed.starts_with('[') && trimmed.ends_with(']'))
        || (trimmed.starts_with('(') && trimmed.ends_with(')'))
    {
        return true;
    }

    // Must have at least 2 alphanumeric characters to be speech
    let alphanumeric_count = trimmed.chars().filter(|c| c.is_alphanumeric()).count();
    if alphanumeric_count < 2 {
        return true;
    }

    // Normalized lowercase alphanumeric with single spaces
    let clean = trimmed
        .to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");

    if clean.is_empty() {
        return true;
    }

    for &h in KNOWN_HALLUCINATIONS {
        let clean_h = h
            .to_lowercase()
            .chars()
            .map(|c| if c.is_alphanumeric() { c } else { ' ' })
            .collect::<String>()
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");

        if clean == clean_h
            || clean.starts_with(&format!("{clean_h} "))
            || clean.contains("amara org")
            || clean.contains("subtitles by")
            || clean.contains("translated by")
        {
            return true;
        }
    }

    false
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
async fn stop_and_transcribe(
    app: tauri::AppHandle,
    recorder: State<'_, audio::AudioRecorder>,
    db: State<'_, Mutex<rusqlite::Connection>>,
    key_store: State<'_, ApiKeyStore>,
    window_store: State<'_, ActiveWindowStore>,
    api_key: Option<String>,
    custom_vocab: Option<String>,
    tone_rules: Option<Vec<ToneProfileRule>>,
    language: Option<String>,
    cleanup_level: Option<String>,
    style_preset: Option<String>,
    transform_mode: Option<String>,
    dont_log_keywords: Option<Vec<String>>,
    send_window_title: Option<bool>,
) -> Result<db::DictationEntry, String> {
    // 0. Safety check: If audio engine is not recording (e.g., stopped from HUD or double clicked),
    // safely return idle state without throwing an unhandled error or resetting UI.
    if !recorder.is_recording() {
        update_tray_recording_state(&app, false);
        if let Some(hud) = app.get_webview_window("hud") {
            let _ = hud.hide();
        }
        let _ = app.emit("hud-state", serde_json::json!({ "mode": "idle" }));
        return Ok(db::DictationEntry {
            id: 0,
            timestamp: "Just now".to_string(),
            raw_text: String::new(),
            polished_text: String::new(),
            active_app: "Idle".to_string(),
            duration_sec: 0.0,
            word_count: 0,
        });
    }

    // 1. Resolve API key from argument or stored state
    let effective_key = match api_key.filter(|k| !k.trim().is_empty()) {
        Some(k) => k,
        None => {
            let guard = key_store.0.lock().map_err(|e| e.to_string())?;
            guard.clone()
        }
    };

    if effective_key.trim().is_empty() {
        let msg = "Please enter your Groq API key in Settings first.".to_string();
        let _ = app.emit("hud-state", serde_json::json!({ "mode": "error", "message": msg }));
        return Err(msg);
    }

    let vocab_str = custom_vocab.unwrap_or_default();

    // 2. Grab the active window title AND target window HWND BEFORE anything changes
    let (active_app, target_hwnd) = {
        #[cfg(target_os = "windows")]
        if let Some((t, h)) = query_current_foreground_window() {
            if let Ok(mut guard) = window_store.0.lock() {
                guard.title = t;
                guard.hwnd = h;
            }
        }
        let guard = window_store.0.lock().map_err(|e| e.to_string())?;
        (guard.title.clone(), guard.hwnd)
    };

    let allow_window_title = send_window_title.unwrap_or(true);
    let app_for_llm = if allow_window_title {
        active_app.clone()
    } else {
        "Text Editor".to_string()
    };

    // Match the active window title against the user's Per-App Tone Profiles!
    let matched_style = if allow_window_title {
        tone_rules
            .as_deref()
            .map(|rules| resolve_style_for_window(&active_app, rules))
            .unwrap_or_default()
    } else {
        String::new()
    };

    // 3. Notify HUD to show processing spinner
    let _ = app.emit("hud-state", serde_json::json!({ "mode": "processing" }));

    // 4. Stop audio capture and get in-memory 16kHz WAV bytes
    let (wav_bytes, duration_sec) = recorder.stop().map_err(|e| {
        update_tray_recording_state(&app, false);
        let _ = app.emit("hud-state", serde_json::json!({ "mode": "error", "message": e }));
        e
    })?;
    update_tray_recording_state(&app, false);

    // Filter 1: Very short accidental trigger (< 0.35s)
    if duration_sec < 0.35 {
        if let Some(hud) = app.get_webview_window("hud") {
            let _ = hud.hide();
        }
        let _ = app.emit("hud-state", serde_json::json!({ "mode": "idle" }));
        let _ = app.emit(
            "hud-warning",
            serde_json::json!({ "message": "Recording too short (< 0.35s). Ignored." }),
        );
        return Ok(db::DictationEntry {
            id: 0,
            timestamp: "Just now".to_string(),
            raw_text: String::new(),
            polished_text: String::new(),
            active_app,
            duration_sec,
            word_count: 0,
        });
    }

    // 5. Transcribe with Whisper-Large-V3-Turbo (with acoustic prompt bias and optional language pinning) & Polish with LLM
    let raw_text = match groq::transcribe_wav_bytes(&effective_key, wav_bytes, &vocab_str, language).await {
        Ok(t) => t,
        Err(e) => {
            let _ = app.emit("hud-state", serde_json::json!({ "mode": "error", "message": e }));
            return Err(e);
        }
    };

    // Filter 2: Whisper silence hallucination filter (discards phantom speech when silent)
    if is_hallucinated_or_empty(&raw_text) {
        if let Some(hud) = app.get_webview_window("hud") {
            let _ = hud.hide();
        }
        let _ = app.emit("hud-state", serde_json::json!({ "mode": "idle" }));
        let _ = app.emit(
            "hud-warning",
            serde_json::json!({ "message": "No speech detected (silence ignored)." }),
        );
        return Ok(db::DictationEntry {
            id: 0,
            timestamp: "Just now".to_string(),
            raw_text: String::new(),
            polished_text: String::new(),
            active_app,
            duration_sec,
            word_count: 0,
        });
    }

    let polished_text = match groq::polish_transcript(
        &effective_key,
        &raw_text,
        &app_for_llm,
        &vocab_str,
        &matched_style,
        cleanup_level.as_deref(),
        style_preset.as_deref(),
        transform_mode.as_deref(),
    )
    .await
    {
        Ok(text) => text,
        Err(e) => {
            eprintln!("Groq polish failed: {e}. Falling back to raw transcript.");
            let _ = app.emit(
                "hud-warning",
                serde_json::json!({ "message": format!("Polish failed: {e}. Raw text pasted.") }),
            );
            raw_text.clone()
        }
    };

    // 6. Hide HUD and inject text directly into the target external window
    if let Some(hud) = app.get_webview_window("hud") {
        let _ = hud.hide();
    }
    let _ = app.emit("hud-state", serde_json::json!({ "mode": "idle" }));
    let _ = injector::inject_text_at_cursor(&polished_text, Some(target_hwnd));

    // 7. Check if this application is on the "don't log" sensitive list
    let lower_app = active_app.to_lowercase();
    let is_sensitive_app = {
        let in_default = DEFAULT_DONT_LOG_KEYWORDS
            .iter()
            .any(|kw| lower_app.contains(kw));
        let in_custom = dont_log_keywords
            .as_deref()
            .unwrap_or(&[])
            .iter()
            .any(|kw| !kw.trim().is_empty() && lower_app.contains(&kw.to_lowercase()));
        in_default || in_custom
    };

    if !is_sensitive_app {
        // Save to %APPDATA% SQLite history
        db::insert_dictation(
            db,
            raw_text.clone(),
            polished_text.clone(),
            active_app.clone(),
            duration_sec,
        )?;
        let _ = app.emit("dictation-added", ());
    } else {
        eprintln!("Sensitive application detected ('{active_app}'). History logging skipped for privacy.");
    }

    let word_count = polished_text.split_whitespace().count() as i64;
    Ok(db::DictationEntry {
        id: 0,
        timestamp: "Just now".to_string(),
        raw_text,
        polished_text,
        active_app,
        duration_sec,
        word_count,
    })
}

#[tauri::command]
async fn run_text_transform(
    key_store: State<'_, ApiKeyStore>,
    api_key: Option<String>,
    text: String,
    mode: String,
) -> Result<String, String> {
    let effective_key = match api_key.filter(|k| !k.trim().is_empty()) {
        Some(k) => k,
        None => {
            let guard = key_store.0.lock().map_err(|e| e.to_string())?;
            guard.clone()
        }
    };

    if effective_key.trim().is_empty() {
        return Err("Please enter your Groq API key in Settings first.".to_string());
    }

    groq::run_text_transform(&effective_key, &text, &mode).await
}

#[tauri::command]
async fn generate_daily_digest_cmd(
    key_store: State<'_, ApiKeyStore>,
    api_key: Option<String>,
    joined_logs: String,
) -> Result<String, String> {
    let effective_key = match api_key.filter(|k| !k.trim().is_empty()) {
        Some(k) => k,
        None => {
            let guard = key_store.0.lock().map_err(|e| e.to_string())?;
            guard.clone()
        }
    };

    if effective_key.trim().is_empty() {
        return Err("Please enter your Groq API key in Settings first.".to_string());
    }

    groq::generate_daily_insights(&effective_key, &joined_logs).await
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        // 1. BULLETPROOF GUARD: Prevents multiple .exe instances from ever spawning
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(main_win) = app.get_webview_window("main") {
                let _ = main_win.show();
                let _ = main_win.unminimize();
                let _ = main_win.set_focus();
            }
        }))
        // 2. Global Shortcut Plugin for push-to-talk / toggle dictation hotkey
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        // 3. Autostart Plugin (Passes "--minimized" when Windows boots)
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        // 4. Keep Suki alive in the background when the main window is closed
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            // 5. Initialize SQLite strictly inside %APPDATA%\Suki\
            let app_data = std::env::var_os("APPDATA")
                .map(std::path::PathBuf::from)
                .unwrap_or_else(|| {
                    app.path()
                        .app_data_dir()
                        .unwrap_or_else(|_| std::path::PathBuf::from("."))
                });
            let data_dir = app_data.join("Suki");
            std::fs::create_dir_all(&data_dir)?;
            let db_path = data_dir.join("suki_history.db");
            let conn = db::init_db(&db_path).expect("Failed to initialize SQLite database");
            app.manage(Mutex::new(conn));

            // 6. Initialize in-memory audio engine, API key store & active window store
            app.manage(audio::AudioRecorder::new());
            let initial_key = keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER)
                .ok()
                .and_then(|e| e.get_password().ok())
                .unwrap_or_default();
            app.manage(ApiKeyStore(Mutex::new(initial_key)));
            app.manage(ActiveWindowStore(Mutex::new(LastExternalWindow {
                title: "Desktop".to_string(),
                hwnd: 0,
            })));

            // Background thread to poll the foreground window every 250ms and cache external windows
            let app_handle_for_tracker = app.handle().clone();
            std::thread::spawn(move || {
                loop {
                    std::thread::sleep(std::time::Duration::from_millis(250));
                    #[cfg(target_os = "windows")]
                    if let Some((title, hwnd)) = query_current_foreground_window() {
                        if let Some(store) = app_handle_for_tracker.try_state::<ActiveWindowStore>() {
                            if let Ok(mut guard) = store.0.lock() {
                                guard.title = title;
                                guard.hwnd = hwnd;
                            }
                        }
                    }
                }
            });

            // 7. Apply Win32 non-activating styles to the HUD overlay & position bottom-center
            if let Some(hud_window) = app.get_webview_window("hud") {
                position_hud_window(&hud_window);
            }

            // 8. BUILD THE WINDOWS SYSTEM TRAY ICON & RIGHT-CLICK MENU
            let show_item =
                MenuItem::with_id(app, "show_dashboard", "Open Suki Dashboard", true, None::<&str>)?;
            let toggle_hud_item =
                MenuItem::with_id(app, "toggle_hud", "Show / Hide Floating HUD", true, None::<&str>)?;
            let quit_item =
                MenuItem::with_id(app, "quit_app", "Quit Suki Completely", true, None::<&str>)?;

            let tray_menu = Menu::with_items(app, &[&show_item, &toggle_hud_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id("suki_tray")
                .tooltip("Suki — Voice Intelligence (Running)")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show_dashboard" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                    "toggle_hud" => {
                        if let Some(hud) = app.get_webview_window("hud") {
                            if hud.is_visible().unwrap_or(false) {
                                let _ = hud.hide();
                            } else {
                                position_hud_window(&hud);
                                let _ = hud.show();
                            }
                        }
                    }
                    "quit_app" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _tray = tray_builder.build(app)?;

            // 9. SILENT BOOT CHECK: If launched by Windows Startup with "--minimized",
            // hide the Dashboard so Suki starts silently in the system tray!
            let args: Vec<String> = std::env::args().collect();
            if args.iter().any(|arg| arg == "--minimized") {
                if let Some(main_win) = app.get_webview_window("main") {
                    let _ = main_win.hide();
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_active_window_context,
            set_api_key,
            get_api_key,
            test_groq_api_key,
            is_recording,
            start_recording,
            cancel_recording,
            stop_and_transcribe,
            generate_daily_digest_cmd,
            run_text_transform,
            list_input_devices,
            quit_app,
            db::get_recent_dictations,
            db::get_all_dictations_for_analytics,
            db::get_today_dictations,
            db::insert_dictation,
            db::delete_dictation,
            db::clear_all_dictations,
            db::clean_old_dictations
        ])
        .run(tauri::generate_context!())
        .expect("Error while running Suki-Win");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hallucination_filter() {
        assert!(is_hallucinated_or_empty(""));
        assert!(is_hallucinated_or_empty("   "));
        assert!(is_hallucinated_or_empty("."));
        assert!(is_hallucinated_or_empty("..."));
        assert!(is_hallucinated_or_empty("[Music]"));
        assert!(is_hallucinated_or_empty("(applause)"));
        assert!(is_hallucinated_or_empty("Thank you."));
        assert!(is_hallucinated_or_empty("Thank you very much."));
        assert!(is_hallucinated_or_empty("Thanks for watching!"));
        assert!(is_hallucinated_or_empty("Thanks for watching."));
        assert!(is_hallucinated_or_empty("Please subscribe"));
        assert!(is_hallucinated_or_empty("Subtitles by the Amara.org community"));
        assert!(is_hallucinated_or_empty("Bye."));

        // Valid speech must not be filtered
        assert!(!is_hallucinated_or_empty("Hello world"));
        assert!(!is_hallucinated_or_empty("Let's review the code for tomorrow's meeting."));
        assert!(!is_hallucinated_or_empty("Fix the bug in the database query."));
    }
}

