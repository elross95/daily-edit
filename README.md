# The Daily Edit

A personal life command center: an installable web app (PWA) with plain HTML, CSS and JavaScript and no build step.

## Files
- `index.html`: the app shell and navigation
- `app.css`: the design system (palette, type, components)
- `app.js`: all views, data model and interactions
- `body/`: the postpartum body journal, a separate page linked from More (`analysis.js` scores and patterns, `body.js` screens and storage, `body.css`)
- `sw.js`: offline support (caches the app files only, never your data)
- `manifest.webmanifest` + `icons/`: home screen install details

## Put it on your iPhone
The app has to be served over HTTPS so iOS can install it. Free options:
1. **GitHub Pages:** push this folder to a repository, then go to Settings → Pages → Deploy from branch.
2. **Netlify Drop:** drag this folder onto app.netlify.com/drop.

Then open the URL in Safari → Share → **Add to Home Screen**.

For a widget-style shortcut, use the Shortcuts app with an "Open URLs" action pointing to `<your-url>/#glance`, then add it to the Home Screen.

## Data and privacy
- Everything is stored in this browser's localStorage on your device. Nothing is sent to a server, and there are no accounts or analytics.
- You can set an optional passcode lock in Settings. It hides the app from casual access, but it does not encrypt your data.
- The body journal keeps its own data and has its own backup, under **Body journal → Journal → Backup**. The Settings backup does not include it.
- Use **Settings → Export backup** regularly. Data in Safari is tied to the URL and the device: a new phone or a cleared Safari history means you restore from a backup.
