## Prove the finished product

Test the final files. Keep reports outside the product. Submit their relative paths in `proofs`, e.g. `["run/report.json"]`. Give **each inventory ID** a full capture with its own visible assertion. Use distinct PNGs except for sections proved together in one reading checkpoint. An inventory checkpoint can also prove a journey. Mark the visible success and recovery or return of each journey with `journey` and `result`, using separate states. Include extra steps as needed. Re-run after source changes.

**Browser** — Run `node "$FORGE" probe product plan.json run` with the delivered entry on desktop and phone. Assert specific text, an input value or an attribute on the actual visible result. Scroll as needed to bring the checked element into view. For interactive journeys exercise a real input before each success and recovery. Hover and scroll alone only suit reading journeys. Assert a different visible result on return. Split long flows across plans of up to 64 steps each.

```json
{"entry":"index.html","widths":[1440,390],"steps":[
  {"id":"details","action":"activate","selector":"#open","checks":[{"selector":"h1","equals":"Lot 7"}],"journey":"inspect","result":"success"},
  {"id":"list","action":"activate","selector":"#back","checks":[{"selector":"#lots","attribute":"data-selected","equals":"7"}],"journey":"inspect","result":"recovery"}
]}
```

When sections of one reading journey appear together, map each additional section ID in `also` to a zero-based index in that step’s `checks`. Use a different selector for each section and keep a separate visible check for the primary ID. Capture the ordinary viewport without `fullPage` or `region`. If sections separate on phone, use separate phone checkpoints and scroll as needed.

```json
{"id":"letter","checks":[{"selector":"#title","equals":"Letter"},{"selector":"#date","equals":"16 January"}],"also":{"date":1}}
```

**Native engine** — Run the target engine and save `report.json` with `kind:"engine"`, engine, version string, entry, source (output of `node "$FORGE" digest product`), passed, errors, runnerLog, testSource and states. Use relative log, test and PNG paths beside the report. Print `PASS <id>` after each assertion succeeds. Each state needs id, input (`touch` for mobile outcomes), width, height, file, digest (SHA-256 of PNG bytes), assertions (observed consequences as strings) and applicable journey/result. Include every level. Disclose simulated input and untested devices.
