const fs = require("node:fs/promises");
const path = require("node:path");

async function main() {
  const manifestPath = path.resolve("android/app/src/main/AndroidManifest.xml");
  let manifest = await fs.readFile(manifestPath, "utf8");
  if (manifest.includes('android:scheme="devweb"')) {
    console.log("DevWeb OAuth deep link is already configured.");
    return;
  }
  const activityStart = manifest.search(/<activity\\b(?=[^>]*android:name=[\"'][^\"']*MainActivity[\"'])[^>]*>/);
  if (activityStart < 0) throw new Error("Could not find the Capacitor MainActivity in AndroidManifest.xml.");
  const activityOpenEnd = manifest.indexOf(">", activityStart) + 1;
  const activityClose = manifest.indexOf("</activity>", activityOpenEnd);
  if (activityClose < 0) throw new Error("Could not find the end of the MainActivity declaration.");
  const intent = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="devweb" android:host="auth" android:path="/callback" />
            </intent-filter>
`;
  manifest = manifest.slice(0, activityClose) + intent + manifest.slice(activityClose);
  await fs.writeFile(manifestPath, manifest);
  console.log("Configured devweb://auth/callback for Android OAuth.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
