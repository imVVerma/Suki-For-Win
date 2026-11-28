use std::thread;
use std::time::Duration;

#[cfg(target_os = "windows")]
use windows::Win32::Foundation::HWND;
#[cfg(target_os = "windows")]
use windows::Win32::UI::WindowsAndMessaging::SetForegroundWindow;

/// Unicode keystroke typing via Windows Win32 SendInput (for text under ~200 characters).
/// Completely avoids modifying or touching the Windows clipboard.
#[cfg(target_os = "windows")]
fn type_via_sendinput(text: &str) -> Result<(), String> {
    use std::mem::size_of;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYBD_EVENT_FLAGS,
        KEYEVENTF_KEYUP, KEYEVENTF_UNICODE, VK_RETURN, VIRTUAL_KEY,
    };

    let mut inputs: Vec<INPUT> = Vec::new();

    for ch in text.chars() {
        if ch == '\r' {
            continue; // Skip CR, handle LF as Return
        }

        if ch == '\n' {
            // Send synthetic Enter key
            inputs.push(INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VK_RETURN,
                        wScan: 0,
                        dwFlags: KEYBD_EVENT_FLAGS(0),
                        time: 0,
                        dwExtraInfo: 0,
                    },
                },
            });
            inputs.push(INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VK_RETURN,
                        wScan: 0,
                        dwFlags: KEYEVENTF_KEYUP,
                        time: 0,
                        dwExtraInfo: 0,
                    },
                },
            });
        } else {
            // Encode as UTF-16 code units for KEYEVENTF_UNICODE
            let mut utf16_buf = [0u16; 2];
            let units = ch.encode_utf16(&mut utf16_buf);

            for unit_ref in units {
                let unit = *unit_ref;
                inputs.push(INPUT {
                    r#type: INPUT_KEYBOARD,
                    Anonymous: INPUT_0 {
                        ki: KEYBDINPUT {
                            wVk: VIRTUAL_KEY(0),
                            wScan: unit,
                            dwFlags: KEYEVENTF_UNICODE,
                            time: 0,
                            dwExtraInfo: 0,
                        },
                    },
                });
                inputs.push(INPUT {
                    r#type: INPUT_KEYBOARD,
                    Anonymous: INPUT_0 {
                        ki: KEYBDINPUT {
                            wVk: VIRTUAL_KEY(0),
                            wScan: unit,
                            dwFlags: KEYEVENTF_UNICODE | KEYEVENTF_KEYUP,
                            time: 0,
                            dwExtraInfo: 0,
                        },
                    },
                });
            }
        }
    }

    if inputs.is_empty() {
        return Ok(());
    }

    unsafe {
        let count = inputs.len() as u32;
        let sent = SendInput(&inputs, size_of::<INPUT>() as i32);
        if sent != count {
            return Err(format!("SendInput only delivered {sent} of {count} events"));
        }
    }

    Ok(())
}

/// Backup all clipboard formats and raw byte payloads
#[cfg(target_os = "windows")]
struct MultiFormatClipboardBackup {
    formats: Vec<(u32, Vec<u8>)>,
}

#[cfg(target_os = "windows")]
impl MultiFormatClipboardBackup {
    fn capture() -> Option<Self> {
        use windows::Win32::Foundation::{HGLOBAL, HWND};
        use windows::Win32::System::DataExchange::{
            CloseClipboard, EnumClipboardFormats, GetClipboardData, OpenClipboard,
        };
        use windows::Win32::System::Memory::{GlobalLock, GlobalSize, GlobalUnlock};

        unsafe {
            if OpenClipboard(HWND::default()).is_err() {
                return None;
            }

            let mut formats = Vec::new();
            let mut format = 0u32;
            loop {
                format = EnumClipboardFormats(format);
                if format == 0 {
                    break;
                }

                if let Ok(handle) = GetClipboardData(format) {
                    if !handle.is_invalid() {
                        let hglobal = HGLOBAL(handle.0);
                        let ptr = GlobalLock(hglobal);
                        if !ptr.is_null() {
                            let size = GlobalSize(hglobal);
                            if size > 0 {
                                let slice = std::slice::from_raw_parts(ptr as *const u8, size);
                                formats.push((format, slice.to_vec()));
                            }
                            let _ = GlobalUnlock(hglobal);
                        }
                    }
                }
            }

            let _ = CloseClipboard();
            Some(MultiFormatClipboardBackup { formats })
        }
    }

    fn restore(self) {
        use windows::Win32::Foundation::{HANDLE, HWND};
        use windows::Win32::System::DataExchange::{
            CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
        };
        use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};

        unsafe {
            if OpenClipboard(HWND::default()).is_err() {
                return;
            }

            let _ = EmptyClipboard();
            for (format, data) in self.formats {
                if let Ok(hglobal) = GlobalAlloc(GMEM_MOVEABLE, data.len()) {
                    let ptr = GlobalLock(hglobal);
                    if !ptr.is_null() {
                        std::ptr::copy_nonoverlapping(data.as_ptr(), ptr as *mut u8, data.len());
                        let _ = GlobalUnlock(hglobal);
                        let _ = SetClipboardData(format, HANDLE(hglobal.0));
                    }
                }
            }

            let _ = CloseClipboard();
        }
    }
}

/// Injects polished text directly into the focused window.
/// - For text under ~200 characters: types via Unicode SendInput directly (zero clipboard modification).
/// - For longer text: backs up all clipboard formats (images, files, text, RTF, HTML),
///   pastes via synthetic Ctrl+V, waits for the paste to land, then restores all clipboard formats.
pub fn inject_text_at_cursor(text: &str, target_hwnd: Option<isize>) -> Result<(), String> {
    if text.is_empty() {
        return Ok(());
    }

    // 0. If target HWND is supplied, restore focus to that target application first
    #[cfg(target_os = "windows")]
    if let Some(raw_hwnd) = target_hwnd {
        if raw_hwnd != 0 {
            unsafe {
                let hwnd = HWND(raw_hwnd as _);
                let _ = SetForegroundWindow(hwnd);
            }
            thread::sleep(Duration::from_millis(50));
        }
    }

    // 1. For text under ~200 chars, type directly via Unicode SendInput without touching the clipboard
    #[cfg(target_os = "windows")]
    if text.chars().count() < 200 {
        return type_via_sendinput(text);
    }

    // 2. For longer text (>= 200 chars), use synthetic Ctrl+V with full multi-format clipboard backup & restoration
    #[cfg(target_os = "windows")]
    let backup = MultiFormatClipboardBackup::capture();

    // Fallback/standard clipboard handling
    let mut clipboard = arboard::Clipboard::new().map_err(|e| format!("Clipboard error: {e}"))?;
    let previous_text = if backup.is_none() {
        clipboard.get_text().ok()
    } else {
        None
    };

    clipboard
        .set_text(text.to_string())
        .map_err(|e| format!("Clipboard write error: {e}"))?;

    // Settle delay for Windows clipboard update
    thread::sleep(Duration::from_millis(40));

    // Synthesize Ctrl + V
    use enigo::{Direction, Enigo, Key, Keyboard, Settings};
    let mut enigo = Enigo::new(&Settings::default())
        .map_err(|e| format!("Keyboard simulator error: {e}"))?;
    let _ = enigo.key(Key::Control, Direction::Press);
    let _ = enigo.key(Key::Unicode('v'), Direction::Click);
    let _ = enigo.key(Key::Control, Direction::Release);

    // Wait for the paste to land in the target window (180ms to ensure large documents receive the payload)
    thread::sleep(Duration::from_millis(180));

    // Restore clipboard formats
    #[cfg(target_os = "windows")]
    if let Some(b) = backup {
        b.restore();
    } else if let Some(old_text) = previous_text {
        let _ = clipboard.set_text(old_text);
    }

    Ok(())
}
