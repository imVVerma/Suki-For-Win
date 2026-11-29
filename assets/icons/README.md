# Suki Icon Pipeline

This directory contains the source vector assets and describes the generation workflow for Suki's platform and system tray icons.

## Vector Sources

- `icon-master.svg`: 1024x1024 high-resolution master asset with the Braun-inspired bar-S symbol, rounded-square container, and subtle inner highlight. Used for high-DPI outputs (64px, 128px, 256px, 512px).
- `icon-simplified.svg`: 1024x1024 simplified variant with solid high-contrast bars (no micro-slits or pips). Used to maintain crisp pixel alignment at low resolutions (16px, 24px, 32px, 48px).
- `icon-tray-recording.svg`: Vector variant featuring the simplified bar-S and an accent recording indicator dot (#A9492C) in the bottom-right corner.

## Generation Workflow

1. **High-Res Platform Icons**:
   ```powershell
   npx tauri icon assets/icons/icon-master.svg
   ```
   Generates standard resolution assets inside `src-tauri/icons/`.

2. **Low-Res Tuned Icons**:
   ```powershell
   npx tauri icon assets/icons/icon-simplified.svg -p 16,24,32,48 -o temp_icons
   npx tauri icon assets/icons/icon-tray-recording.svg -p 32 -o temp_tray
   ```

3. **Multi-Resolution Windows ICO Assembly**:
   ```powershell
   python scripts/assemble_ico.py
   ```
   Combines tuned 16px, 24px, 32px, and 48px frames with high-res 64px, 128px, and 256px frames into a single `src-tauri/icons/icon.ico` file and outputs system tray PNGs (`tray-icon.png`, `tray-recording.png`).
