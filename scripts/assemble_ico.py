import os
from PIL import Image

def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root, "src-tauri", "icons")
    temp_icons_dir = os.path.join(root, "temp_icons")
    temp_tray_dir = os.path.join(root, "temp_tray")

    img_16 = Image.open(os.path.join(temp_icons_dir, "16x16.png")).convert("RGBA")
    img_24 = Image.open(os.path.join(temp_icons_dir, "24x24.png")).convert("RGBA")
    img_32 = Image.open(os.path.join(temp_icons_dir, "32x32.png")).convert("RGBA")
    img_48 = Image.open(os.path.join(temp_icons_dir, "48x48.png")).convert("RGBA")
    img_64 = Image.open(os.path.join(icons_dir, "64x64.png")).convert("RGBA")
    img_128 = Image.open(os.path.join(icons_dir, "128x128.png")).convert("RGBA")
    img_256 = Image.open(os.path.join(icons_dir, "128x128@2x.png")).convert("RGBA")

    # Overwrite src-tauri/icons/32x32.png with the tuned 32x32
    img_32.save(os.path.join(icons_dir, "32x32.png"))

    # Tray variants
    img_32.save(os.path.join(icons_dir, "tray-icon.png"))
    tray_rec = Image.open(os.path.join(temp_tray_dir, "32x32.png")).convert("RGBA")
    tray_rec.save(os.path.join(icons_dir, "tray-recording.png"))

    # Assemble multi-resolution icon.ico with tuned 16/24/32/48 and high-res 64/128/256
    ico_path = os.path.join(icons_dir, "icon.ico")
    # Base image for save is 256x256, with append_images containing the other sizes
    img_256.save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
        append_images=[img_128, img_64, img_48, img_32, img_24, img_16]
    )

    print("Successfully assembled tuned icon.ico and tray icons.")

if __name__ == "__main__":
    main()
