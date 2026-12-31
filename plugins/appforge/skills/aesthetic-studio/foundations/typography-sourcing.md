# Choosing type for a real surface

## Inspect the work first

Keep sound type in an existing identity. Inspect a relevant live example when its construction matters.

```sh
node "$FORGE" inspect-ref "https://example-reference.com/"
```

Read the loaded faces, sizes and weights against the visible result. A computed family alone cannot confirm the rendered glyph. Test real words in the intended language, including numerals, accented letters and the most difficult pair. Compare a working specimen with an alternative in its actual heading, task row or small label. Check the narrowest and an intermediate width.

## Find a family

Search by coverage or a known name. Familiar faces remain eligible. The default has no popularity adjustment. An exact name comes first among compatible families. `--niche` optionally narrows a broad search, `--fresh` sorts ties by release date when available, and `--offline` uses a short fallback list. Treat a catalogue match as a lead. Confirm the licence, script and weights of the actual files.

```sh
node "$FORGE" font-search "DM Sans" --script latin
node "$FORGE" font-search --script cyrillic --category sans
node "$FORGE" font-search --script cyrillic --category serif --niche
node "$FORGE" font-search --foundries
```

## Bring the chosen files into the product

Use existing licensed local files if possible. For an open face with permitted redistribution, fetch only the cuts you use. Include the applicable licence alongside the files.

```sh
node "$FORGE" font-fetch "<Chosen Family>" prototype/fonts --weights "400;600" --script cyrillic --sample "Real phrase from brief"
node "$FORGE" font-fetch --url "https://foundry.example/Face.woff2" --family "<Name>" --weight 500 prototype/fonts
```

Inspect `specimen-*.png`, link `./fonts/fonts.css`, wait for the local fonts and recheck offline. Inspect punctuation, fallbacks and line breaks with the actual copy. Use the font's kerning first. Adjust a specific display pair only when the rendered word needs it. Never fake an absent weight or draw a custom alphabet just to add character.

## Compare before committing

For open type try three plausible faces at the same measure. Keep the best reading even if the family is ordinary. Explore another role, fitting or width within an existing identity when it is fixed. Never select by rarity or a genre table. Use the role, not the sample font name, to frame a search.

Use `node "$FORGE" type-study STUDY.json NEW_DIR` with relative font and licence paths under the JSON directory. Example shape for local files you have verified and may embed and copy into this private study.

```json
{
  "lang": "en",
  "title": "Timber Tectonics",
  "body": "In studio · 10 weeks · About 12 hours a week",
  "fonts": [
    {"family":"DM Sans","weight":500,"file":"dm.woff2","license":"dm-OFL.txt"},
    {"family":"Hanken Grotesk","weight":500,"file":"hg.woff2","license":"hg-OFL.txt"},
    {"family":"Barlow Semi Condensed","weight":500,"file":"bsc-500.woff2","license":"bsc-OFL.txt"}
  ]
}
```

Open the editable HTML and both PNGs. The report shows observed platform glyph providers and measured line widths. It detects a fallback in the supplied strings. Confirm the face name, permitted weights, embed terms and required script from the release. A single sample cannot verify a whole alphabet or a licence. Inspect specific letters, x-height, counters and spacing at comparable optical size in the final working roles. Give a concrete reason for the choice and share the relevant trial.
