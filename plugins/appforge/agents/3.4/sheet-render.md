## Measure HTML artwork

Run on trusted local work only. Put the original sheet and a separate type/sketch comparison in one static HTML file. Bundle fonts and assets under the editable directory. Keep both roots visible, non-overlapping and sized by your design. The viewport is 1600 × 1040 at 1×. Larger roots are captured in full.

```html
<main data-sheet>
  <span data-proof="display">…</span>
  <span data-proof="body">…</span>
  <figure data-proof="large composition">…</figure>
  <!-- Mark the other visible elements in place. -->
</main>
<aside data-trials>…</aside>
```

Use all twelve keys on the elements already doing those jobs. A space separates keys. Repeating a non-type key measures the union. For a scene that bleeds outside a nested SVG, put the key on its visible containing figure. Mark one readable line per type role. Use local `@font-face` URLs. For outlined display lettering, mark its inline SVG and include the corresponding SVG file. Keep both action states inside `action`.

```sh
node "$FORGE" sheet-render editable index.html capture
```

Use a new folder beside editable. Inspect `capture/board.png` and `capture/trials.png`. Load `capture/measured.json` as the start of your response. It already contains the measured fields below, including unambiguous font files and paths relative to the parent of capture. Add your own decisions, actual lettering details, artwork tool and credits. Save the completed response next to the capture folder. Keep the receipt and renders together.

| Keys | Response |
|---|---|
| large, small | large, small |
| display, body | typeProof.KEY.rect |
| composition, imagery, action | decisions.KEY.boardRect |
| before, after | interaction.KEYRect |
| signature, mono, graphic | specimens.KEY |

Use the rendered family, numeric weight and loaded font file for live text. The receipt binds the entire editable folder and exports. Render again after changes. Check masks, overprinting, readability and authorship visually.
