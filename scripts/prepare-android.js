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
  const packageInfo = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
  const htmlPath = path.join(web, "index.html");
  let html = await fs.readFile(htmlPath, "utf8");
  html = html.replace('content="width=device-width, initial-scale=1.0"', 'content="width=device-width, initial-scale=1.0, viewport-fit=cover"');
  html = html.replace("</head>", '<meta name="devweb-version" content="' + packageInfo.version + '">' + String.fromCharCode(10) + "</head>");
  const nl = String.fromCharCode(10);
  html = html.replace('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">' + nl + '<link rel="stylesheet" href="android-app.css">');
  html = html.replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>', '<script src="android-app.js"></script>' + nl + '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>');
  await fs.writeFile(htmlPath, html);
  console.log("Prepared standalone DevWeb Android bundle.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
