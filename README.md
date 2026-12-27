# Dev Web

Dev Web is a lightweight coding workspace with a script editor, basic code checker, saved projects and an Experiment-language runner.

## Run the desktop app
1. Install a current Node.js LTS release.
2. Download or clone this repository.
3. Open a terminal in the project folder and run `npm install`, then `npm start`.

## Web version
The browser app lives in `docs/app/`. The public landing page lives in `docs/`.
Once GitHub Pages is enabled for this repository, the site will be available at:
https://ggxplayer.github.io/DevWeb/

## Current limitations
- The built-in runner executes Experiment-language scripts only. Other language choices currently provide editing and limited analysis; they do not include language runtimes.
- The web version opens external websites in a new browser tab because many sites block embedding.
- The desktop app's embedded browser uses Electron-specific functionality and is not available in ordinary web browsers.
- Desktop installers are built by GitHub Actions when a version tag such as `v1.2.0` is pushed.

## Main files
- `index.html`, `style.css`, `script.js`: desktop renderer
- `main.js`: Electron main process
- `docs/index.html`: public landing page
- `docs/app/`: browser-based workspace
- `.github/workflows/`: deployment, checks and desktop release automation
