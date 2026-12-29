# Nimmi Pawar's portfolio

A single static page with a small 3D consulting room. No build step.

Run it locally with any static server:

    python -m http.server 4173

- `index.html` holds all the words.
- `js/nimmi.js` is the character, `js/room.js` the room, `js/jobs.js` the object for each job, `js/pets.js` her two Labradors and three cats.
- `js/interface.js` runs the menu, reading progress, copy button and five-question email draft. It works without 3D.
- `js/home.js` turns the scroll position into camera and movement.
- Fonts: Melodrama and Supreme, from Fontshare (see `licenses/`). 3D: three.js (see `vendor/three-LICENSE.txt`).


- Display type: Magilio Regular by Prioritype (user-supplied personal-use demo; see `licenses/Magilio-demo.txt`). Supreme remains the body face, with Melodrama retained for display glyph fallback. Do not reuse the demo in commercial projects.
