# a_localite //

*Not a local by birth, but a local by curiosity.*

The site for **a_localite**: pencil sketches of places that feel lived in. It's a static site in plain HTML, CSS and JS, with no build step.

- `index.html`: home. The name is drawn stroke by stroke, then the name story, the ritual, the sketchbook, Madurai, what the page is about, and contact.
- `about.html`: about us. Why it started, the artist (a pencil drawing that develops into a photograph as you scroll), and the letter.

## Palette

`#000000` · `#171717` · `#32292A` · `#373A3D` · `#B2A5A1` · `#FFFFFF`

## Adding your own sketches

The sketchbook currently holds generated stand-in sketches (`assets/sketches/*.svg`, made by `tools/make-sketches.mjs`).
To use real scans:

1. Put your scans in `assets/sketches/` (jpg/webp, around 1600px on the long side is plenty).
2. In `index.html`, inside `<section id="sketchbook">`, change each `<img src>`, `width`/`height` and `alt`.
3. Update the matching `data-title` / `data-meta` on the `<figure>` and the caption text below it. The lightbox reads these.

To add or remove a sketch, copy or delete a whole `<figure class="sheet">` block.

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Contact

📬 alocalite@gmail.com · Bangalore

Tsrd //
