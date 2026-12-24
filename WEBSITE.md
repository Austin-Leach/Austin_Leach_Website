# Austin Leach

Run `node preview.mjs` from this folder, then open http://127.0.0.1:4174/.
Any static HTTP server also works. The globe fetches a local JSON file, so use HTTP when previewing.
No build or dependency installation is needed.

## Editing

Update the profile in [content.js](content.js). After changes, run `node refresh-fallback.mjs` to sync the plain HTML version in [index.html](index.html). This uses Node built-ins only. Empty project titles and descriptions show “to add”.
The seven project slots use illustrations in matching order in [display.js](display.js).
The copy is trusted HTML. Review the email address and original résumé PDF before publishing.

## Pacific link

[orbit.js](orbit.js) draws the stationary Pacific globe, satellite, ships and F-15 formation from concept 21. The canvas is drawn once at 1320 × 1400. The inline SVG guides in index.html use the same 660 × 700 coordinate system and remain visible while the globe loads. The static fallback is [pacific.png](assets/pacific.png), captured from the canvas. Refresh it if the artwork changes. The site serves [austin-portrait.jpg](assets/austin-portrait.jpg) and retains the original PNG as the source.

[Land geometry](assets/land.json) contains sorted longitude crossings every half degree from 89.75° S to 89.75° N.
Derived from public domain [Natural Earth 1:110m land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
Space Grotesk, Inter and IBM Plex Mono are Latin WOFF2 files from Fontsource. Their OFL licenses are in assets.
