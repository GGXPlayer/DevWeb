const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const web = path.join(root, "www");
async function copy(source) {
  const from = path.join(root, source);
  const to = path.join(web, source);
  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.copyFile(from, to);
}
async function main() {
  await fs.rm(web, { recursive: true, force: true });
  await fs.mkdir(web, { recursive: true });
  for (const file of ["index.html", "style.css", "script.js", "android-app.css", "android-app.js", "docs/app/auth-config.js", "docs/app/auth-client.js"]) await copy(file);
  console.log("Prepared standalone DevWeb Android bundle.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
