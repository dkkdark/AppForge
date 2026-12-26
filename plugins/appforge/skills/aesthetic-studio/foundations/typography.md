# Foundations: Typography

Timeless typographic craft drawn from classical book, editorial, and digital typography.

## Core references
- Robert Bringhurst — *The Elements of Typographic Style*
- Matthew Butterick — *Practical Typography* (`practicaltypography.com`)
- Ellen Lupton — *Thinking with Type*
- Erik Spiekermann — *Stop Stealing Sheep & Find Out How Type Works*

## Principles to apply
1. **Choose type for the researched style — and actually load it:** select real typefaces that match the tone and language/script (Latin, Cyrillic, etc.) of the researched style. Always load the chosen web fonts (via `@font-face`, Fontsource, or Google Fonts) so the rendered result never silently falls back to bare system `Arial`, `Times New Roman`, or `Courier New`.
2. **Clear modular scale:** establish 3–4 distinct typographic roles (display/heading, body, UI label, metadata/mono) with clear size and weight contrast. Avoid dozens of slightly different sizes.
3. **Readable measure and leading:** keep body copy comfortable to scan (roughly 45–75 characters per line where prose appears) with generous line height (`1.4–1.6` for body; tighter `0.95–1.2` for large display headings).
4. **Optical spacing & numerals:** tighten letter-spacing gently on large display sizes; keep body text natural; use `font-variant-numeric: tabular-nums` for prices, tables, counters, and live readings so numbers align cleanly.
5. **Restraint in pairing:** one strong typeface with well-chosen weights often outperforms three competing fonts. When pairing two families, give each a clear structural role.
6. **Real, human copy:** write concise, domain-authentic labels and content in the user's language. Avoid placeholder text or inflated marketing filler.
