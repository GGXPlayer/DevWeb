const fs = require("node:fs/promises");
const path = require("node:path");

async function main() {
  const manifestPath = path.resolve("android/app/src/main/AndroidManifest.xml");
  let manifest = await fs.readFile(manifestPath, "utf8");
  if (manifest.includes('android:scheme="devweb"')) {
    console.log("DevWeb OAuth deep link is already configured.");
    return;
  }

  // Capacitor's generated manifest can use a package-qualified or relative
  // activity name, so locate the launcher activity by its MAIN/LAUNCHER filter.
  const activities = [...manifest.matchAll(/<activity\\b[^>]*>[\\s\\S]*?<\\/activity>/g)];
  const activity = activities.find(match =>
    /android\\.intent\\.action\\.MAIN/.test(match[0]) &&
    /android\\.intent\\.category\\.LAUNCHER/.test(match[0])
  ) || activities.find(match => /android:name="[^"]*MainActivity"/.test(match[0]));

  if (!activity) {
    throw new Error("Could not find the launcher activity in AndroidManifest.xml.");
  }

  const activityBlock = activity[0];
  const closingTag = activityBlock.lastIndexOf("</activity>");
  const intent = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="devweb" android:host="auth" android:path="/callback" />
            </intent-filter>
`;
  const updatedBlock = activityBlock.slice(0, closingTag) + intent + activityBlock.slice(closingTag);
  manifest = manifest.slice(0, activity.index) + updatedBlock + manifest.slice(activity.index + activityBlock.length);

  await fs.writeFile(manifestPath, manifest);
  console.log("Configured devweb://auth/callback on the Android launcher activity.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
