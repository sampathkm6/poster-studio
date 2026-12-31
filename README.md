# Poster Studio

Makes 1080 × 1080 Work Anniversary and Birthday posters. Text and photo are edited directly on the poster and downloaded as PNG. Photos stay in the browser and are not uploaded anywhere.

## Run locally

Needs Node.js 18 or newer. There is nothing to install.

```bash
npm start
```

Open http://localhost:3000.

## Deploy to GitHub Pages

1. Create a repository on GitHub and push this folder to its `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions** and run **Deploy to GitHub Pages** (later pushes to `main` deploy automatically).

```bash
git init
git add .
git commit -m "Poster Studio"
git branch -M main
git remote add origin https://github.com/<owner>/<repository>.git
git push -u origin main
```

## Deploy to a Node.js host

Start command: `npm start`. Set the environment variable `HOST=0.0.0.0` so the server accepts outside connections; `PORT` is read from the environment.

## Files

| Path | Purpose |
|---|---|
| `server.js` | Local / Node.js web server |
| `public/index.html`, `poster.css`, `poster.js` | The app |
| `public/kudometrics-logo.svg`, `public/font/scriptin.ttf` | Logo and script font |

Other files in `public/` belong to an earlier version and are not published to GitHub Pages.
