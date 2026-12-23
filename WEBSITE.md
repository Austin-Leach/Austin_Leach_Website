# Austin Leach

Run `node preview.mjs` from this folder, then open http://127.0.0.1:4174/.
Any static HTTP server also works. The globe fetches a local JSON file, so use HTTP when previewing.
No build or dependency installation is needed.

## Editing

Update the profile in [content.js](content.js). Empty project titles and descriptions show “to add”.
The seven project slots use illustrations in matching order in [display.js](display.js).
The copy is trusted HTML. Review the email address and original résumé PDF before publishing.

## Pacific link

[orbit.js](orbit.js) draws the stationary Pacific globe, satellite, ships and F-15 formation from concept 21. It redraws when the canvas changes size.

[Land geometry](assets/land.json) contains sorted longitude crossings every half degree from 89.75° S to 89.75° N.
Derived from public domain [Natural Earth 1:110m land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
Space Grotesk, Inter and IBM Plex Mono are Latin WOFF2 files from Fontsource. Their OFL licenses are in assets.
