const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const root = path.resolve(__dirname, "..");
const svgPath = path.join(root, "build", "devweb-android-icon.svg");
const androidRes = path.join(root, "android", "app", "src", "main", "res");
const sizes = { mdpi:48, hdpi:72, xhdpi:96, xxhdpi:144, xxxhdpi:192 };
async function main() {
  const svg = await fs.readFile(svgPath);
  for (const [density, size] of Object.entries(sizes)) {
    const dir = path.join(androidRes, "mipmap-" + density);
    await fs.mkdir(dir, { recursive: true });
    const png = await sharp(svg).resize(size, size).png().toBuffer();
    await fs.writeFile(path.join(dir, "ic_launcher.png"), png);
    await fs.writeFile(path.join(dir, "ic_launcher_round.png"), png);
  }
  const drawable = path.join(androidRes, "drawable-nodpi");
  await fs.mkdir(drawable, { recursive: true });
  await fs.writeFile(path.join(drawable, "devweb_icon.png"), await sharp(svg).resize(512,512).png().toBuffer());
  const adaptive = path.join(androidRes, "mipmap-anydpi-v26");
  await fs.mkdir(adaptive, { recursive: true });
  const xml = name => `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/devweb_icon_background"/>\n    <foreground android:drawable="@drawable/devweb_icon"/>\n</adaptive-icon>\n`;
  await fs.writeFile(path.join(adaptive, "ic_launcher.xml"), xml());
  await fs.writeFile(path.join(adaptive, "ic_launcher_round.xml"), xml());
  const values = path.join(androidRes, "values");
  await fs.mkdir(values, { recursive: true });
  await fs.writeFile(path.join(values, "devweb_icon_colors.xml"), '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="devweb_icon_background">#020018</color></resources>\n');
  console.log("Installed DevWeb launcher icon assets.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
