## Measure HTML artwork

Use trusted original static HTML with local assets. Give three non-overlapping roots their own natural proportions. The viewport is 1600 × 1040 at 1×. Larger roots are captured in full. Keep them visible and free of scroll containers. The labels below are invisible attributes, never text.

| Root | Required data-proof keys | Further keys |
|---|---|---|
| data-sheet | large, signature, composition, imagery | display, body, graphic |
| data-uses | small, action, before, after | display, body, graphic, mono |
| data-trials | sketches and type trials | mono |

Assign all twelve keys, each to one root only. No fixed layout. Mark the existing elements, e.g. `<figure data-proof="large composition">`. Repeat a non-type key within its root to take the bounding union. For a bleed mark the visible frame. Action contains both separate states. Place small on a compact real use. Select display and body on one unwrapped line each with bundled `@font-face` files. An outlined display can be a visible inline SVG containing paths, with a matching standalone SVG file. Specify its family and weight manually. For documentary proof use a visible local photo in an img or single-image background on the main surface, at a scale where it can be inspected. Layers obscuring the subject lose credit.

```sh
node "$FORGE" sheet-render editable index.html capture
```

Use a fresh destination outside editable. Inspect board.png, uses.png and trials.png at reduced and actual size. Inspect findings for design notes or mechanical patterns. Start response.json from capture/measured.json beside the capture folder. It fills panels, crops, paths, receipt and unambiguous fonts. Add decisions, font details, credits, tool and any provisional details. Render again if the editable sources change. Preserve paths and the receipt. Run check before handing off.

For native exports the same keys map to panels board, uses or trials. Use the root’s local [x, y, width, height]. Set large, small, typeProof.{display,body}.rect, decisions.{composition,imagery,action}.boardRect, interaction.{before,after}Rect, specimens.{signature,mono,graphic}. Include artwork.native.board and .uses as literal visible text transcripts plus .photos as visible board photo filenames in editable. The reviewer must inspect layers and compare exports independently.

For a live name place signature on its visible text. The same lettering may work in mono. Graphic may be the product itself, a typographic relationship, a key control or an object in play. It must differ from the signature. Do not add a specimen to the public work. If the brief calls for a small working comparison, keep it in editable/demo.html alongside the static studies, with shared local assets. Test it separately. The renderer leaves this sample alone unless explicitly requested.

For HTML introductions, photographic catalogues, object details and visits with baseline.sections provide a working sample of the first decision. Use `node "$FORGE" sheet-render editable index.html capture --sample` for your own trusted HTML. When baseline.sections is present in productContext, put data-visit="TARGET" on one visible region for each listed ID. Mark real content, including relevant copy or imagery. Do not mark the whole page, a heading, hidden menu, duplicate list or link. Check visit-1280-1.png through visit-390-2.png alongside the opening views. The browser opens editable/demo.html separately with the local files, saves entry-1440.png, entry-390.png and entry-1280.png. Verify all three. Check the first scroll boundary on the 1280 × 720 laptop. If the competing site establishes the subject and answers a key question in that space, ensure your image leaves room for the same information. Keep a required subject photograph visible before the fold in each. Test every link, control, keyboard focus and the route back yourself. Submission never executes the sample.
