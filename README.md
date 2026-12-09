# Cutting Chai

Brand site and 3-D store for **Cutting Chai**, a fictional Mumbai-style cutting-chai stall in Jackson Heights, Queens.
Part of my Core 3 final branding project: *Half a glass. Full conversation.* (एक कटिंग, दो बातें)

**Live:** https://aarohi-006.github.io/cutting-chai/

## Pages
- `index.html` + `site.css`: the brand showcase (story, identity, sleeves, posters, paper goods, merch, social)
- `store.html` + `store.css` + `store.js`: the 3-D stall, built with three.js r128, with the real posters, menu and sleeves on its walls

## Folders
- `img/`: brand artwork (posters, sleeves, cups, postcards, totes, stickers, mockups)
- `fonts/`: Rozha One and Playfair Display (SIL Open Font License)
- `vendor/`: three.js r128 and OrbitControls, so the site works without a CDN

## Run it locally
The 3-D store loads images as textures, so open it through a local server, not by double-clicking:
`python3 -m http.server` in this folder, then visit http://localhost:8000
