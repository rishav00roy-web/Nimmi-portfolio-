# Nimmi Pawar's portfolio

A single static page with a small 3D consulting room. Hosting needs no build step.

Run it locally with any static server:

    python -m http.server 4173

- `index.html` holds all the words.
- `js/nimmi.js` is the character, `js/room.js` the room, `js/jobs.js` the object for each job, `js/pets.js` her two Labradors and three cats.
- `js/interface.js` runs the menu, reading progress, copy button and five-question email draft. It works without 3D.
- `js/voxel.js` turns coloured cubes into 3D shapes. The heavy maths is Rust, in `rust/`, compiled to `wasm/shapes.wasm`.
- `js/review.js` runs the "Spot what the AI missed" game. The visit is made up; its words are in `index.html`.
- `js/home.js` turns the scroll position into camera and movement.
- Fonts: Melodrama and Supreme, from Fontshare (see `licenses/`). 3D: three.js (see `vendor/three-LICENSE.txt`).
- Display type: Magilio Regular by Prioritype (user-supplied personal-use demo; see `licenses/Magilio-demo.txt`). Supreme remains the body face, with Melodrama retained for display glyph fallback. Do not reuse the demo in commercial projects.

## Changing the resume

Edit `resume/resume.html`, open it in Edge or Chrome, and print it to `resume/Nimmi-Pawar-Resume.pdf` (A4, no headers or footers). It leaves out her phone numbers and home area on purpose.

## Changing the Rust part

The compiled file is committed, so this is only needed after editing `rust/`. Install Rust once from https://rustup.rs, then:

    rustup target add wasm32-unknown-unknown
    cargo test --manifest-path rust/Cargo.toml
    cargo build --release --target wasm32-unknown-unknown --manifest-path rust/Cargo.toml
    cp rust/target/wasm32-unknown-unknown/release/shapes.wasm wasm/
