const fs = require("node:fs/promises");
const path = require("node:path");

async function main() {
  const packagePath = path.resolve("package.json");
  const gradlePath = path.resolve("android/app/build.gradle");
  const pkg = JSON.parse(await fs.readFile(packagePath, "utf8"));
  const match = String(pkg.version || "").match(/^(\\d+)\\.(\\d+)\\.(\\d+)$/);
  if (!match) throw new Error("package.json version must use major.minor.patch.");
  const major = Number(match[1]), minor = Number(match[2]), patch = Number(match[3]);
  if (major > 2000 || minor > 999 || patch > 999) throw new Error("App version is too large for the Android versionCode mapping.");
  const versionCode = major * 1000000 + minor * 1000 + patch;
  let gradle = await fs.readFile(gradlePath, "utf8");
  if (!/versionCode\\s+\\d+/.test(gradle) || !/versionName\\s+["'][^"']+["']/.test(gradle)) {
    throw new Error("Could not find Android defaultConfig versionCode/versionName.");
  }
  gradle = gradle.replace(/versionCode\\s+\\d+/, "versionCode " + versionCode);
  gradle = gradle.replace(/versionName\\s+["'][^"']+["']/, 'versionName "' + pkg.version + '"');
  await fs.writeFile(gradlePath, gradle);
  console.log("Configured Android version " + pkg.version + " (versionCode " + versionCode + ").");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
