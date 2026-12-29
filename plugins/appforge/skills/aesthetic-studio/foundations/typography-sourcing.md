# Expressive Typography Sourcing (`font-search`, `font-fetch`, `inspect-ref`)

Great contemporary design starts with intentional, non-cliché typography — **never** by lazily repeating overused LLM defaults or forcing a serif onto a modernist grotesque reference.

## 1. Inspect What the Reference Actually Uses First
Before picking fonts, run `inspect-ref` on your primary live visual lead:
```sh
node "$FORGE" inspect-ref "https://example-reference.com/"
```
Check its real `loadedWebfonts`, `h1Font`, `bodyFont`, `h1Weight`, and `h1Size`. If the reference achieves its authority with a crisp Swiss grotesque or technical sans, **do NOT reflexively swap in a florid display serif** just to "look editorial."

## 2. Search Beyond Overused Defaults
AppForge's `font-search` queries the live full Google Fonts catalog (1,700+ families) and **automatically filters out overused AI/LLM cliché fonts by default**, surfacing lesser-known variable and designer-credited families for your exact script:
```sh
node "$FORGE" font-search --script cyrillic --category sans
node "$FORGE" font-search --script cyrillic --category serif --fresh
node "$FORGE" font-search --script cyrillic --category display
node "$FORGE" font-search --script cyrillic --category mono
```
To explore **independent open-source foundries** (Velvetyne, Fontshare, Uncut.wtf, Collletttivo, Open Foundry, and open GitHub OFL releases):
```sh
node "$FORGE" font-search --foundries
```

## 3. Download & Bundle Locally with Rendered Specimen Verification
Bundle every chosen typeface locally into your prototype/product so builds stay 100% offline-reproducible:
```sh
node "$FORGE" font-fetch "<Chosen Family>" prototype/fonts --weights "400;500;600;700" --script cyrillic --sample "Real phrase from brief"
```
Or bundle any direct open-licensed `.woff2`/`.ttf` URL from an independent foundry:
```sh
node "$FORGE" font-fetch --url "https://foundry.example/Face.woff2" --family "<Name>" --weight 500 prototype/fonts
```
Always inspect the rendered `specimen-*.png` to verify localized glyphs, numerals, punctuation, and weight balance before writing CSS, and link `./fonts/fonts.css` in HTML.
