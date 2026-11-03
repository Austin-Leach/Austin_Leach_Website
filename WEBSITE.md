# Austin Leach — Personal display

Plain HTML, CSS, and JavaScript. No install or build required.

## Open on Windows

Double-click `index.html` for a direct local preview. For the HTTP preview (recommended for the embedded PDF), open PowerShell and run:

```powershell
cd C:\Users\adale\Github_Repos\my-website
node preview.mjs
```

Open http://127.0.0.1:4173 in your browser. Leave the terminal open; Ctrl+C stops it. Requires Node.js.

## Update content

Edit the `profile` object at the top of `display.js`: biography, résumé path, portrait path, YouTube and Letterboxd URLs, family photos and video links. Copy media to `assets/` and use relative paths. Empty fields display explicit placeholders. Only add trusted HTTPS profile/video links. Section text and the button map are also in `display.js`; appearance is in `display.css`.

PBs: 1 Home, 2 About, 3 Résumé, 6 Family, 7 Videos, 8 Interests, 9 Manga, 14 Letterboxd, 15 GitHub, 16 LinkedIn, 20 Help. All others are disabled and visibly unassigned. Hash links and browser history work without a router or server configuration.

Tab and Enter/Space operate controls. Arrow keys move through assigned buttons in numerical perimeter order; Escape goes Home. The inner content area scrolls independently. External profile and PDF-view links open a new tab; PDF download uses the original filename.

The prior homepage is preserved in `jtc_index_original.html`; original tree-care assets and pages are untouched. Publishing and GitHub synchronization are managed separately from the local preview.
