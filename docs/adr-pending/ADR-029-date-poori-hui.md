## ADR-029 · Date poori hui: the summary as end credits, and a story card to share

**Context.** The post-workout summary is the moment people would share, and in v1 it was a static list of tiles. W3 of the v2 brief: make it feel like the end credits of a love story, add fun volume equivalents, and make it shareable as an Instagram story, without breaking anything that makes v1 trustworthy. That means offline, no network, the strict CSP, deterministic numbers, accessible, and under +0.5 KB of initial JS.

### 1. The reveal is decoration over a complete page

- **Sequence** (`src/modules/gym/screens/summaryReveal.ts`, one pure timeline in ms):
  1. "Date poori hui" and the title, over a pink bloom.
  2. The three stats count up for 900 ms.
  3. The fun line.
  4. The muscle map lights region by region.
  5. The PRs land as gold "NAYA RECORD" rubber stamps; `haptic('pr')` fires once, at the first stamp's impact.
  6. The love line, then the buttons.

  The total is about 3.2 s without records and at most 3.9 s with many. Stamps after the third land together with it, so a long list never drags (tested).

- **"In order of work done"** is read as the order the session first worked each region: the time of its first set. The body lights up the way the date went. Ties go to the hotter region (`regionOrder`, tested). The other reading, most-worked first, would light the brightest regions first and end on the dimmest, which is an anticlimax.
- **Always usable.** Every element is in the DOM from the first frame. The counting number is an `aria-hidden` copy laid over the final value, which keeps its place (RESEARCH §5, number roll-ups). Screen readers and layout therefore always have the final state, and the e2e and unit tests check it. Only `opacity` and `transform` animate. The count-up re-renders three small spans per frame for 900 ms.
- **Skip.**
  - Any `pointerdown`, `keydown` or `wheel` ends the reveal and shows the final state.
  - So does keyboard focus reaching a button or link. Focus arriving on the heading does not: App focuses every new screen's `h1`. This is tested with a mutation that fails without the filter.
  - While the reveal plays, the buttons have `pointer-events: none`, and a skip by tap also swallows that tap's own click, within 600 ms (the same idea as the app's ghost-tap guard, ADR-025, done locally: importing the shared guard into this lazy chunk reshuffled Rollup's shared chunks and cost about 260 B of first-download overhead). On a touchscreen the click is aimed when the finger lifts, which is after the `pointerdown` has already shown the buttons, so `pointer-events` alone does not stop a skip tap pressing a button it never saw. A fresh review found this. An e2e test on a tall screen, where the hidden buttons are in view, fails without the guard. The tap shows the buttons, and the next tap works.
  - Skipping lands every stamp at once, so it buzzes then if it hasn't yet.
- **Credits roll.** On a phone the records, love line and buttons are below the fold (about 1,000 px of content on an 844 px screen). While the person is hands-off, each stage that lands below the fold is scrolled into view (`scrollIntoView` smooth, `block: 'end'`), and the sequence ends with the buttons on screen. Any touch, key or wheel ends the reveal and with it the roll, so it never fights the person. There is none under reduced motion, and none after a skip.
- **No sideways wobble.** The credits column is full-bleed with `overflow-x: clip`, with `hidden` as the fallback for Safari < 16. The glows and the stamps' ink rings are clipped only at the screen edge and never widen the layout viewport. Pass 1 caught this: the hero glow had made `innerHeight` 989 on an 844 px phone.
- **Reduced motion** (OS or in-app setting): `useReducedMotion()` means the reveal never starts. The CSS also drops the animations under both reduced-motion selectors as a backstop. Haptics stay (RESEARCH §5, "Keep: … haptics"), so records still buzz once on arrival (tested).
- **History reviews** (`/progress/session/:id`) are an everyday screen: no reveal and no haptic, but the share button is there.
- **Bodyweight sessions** show Reps (or Hold) as the third stat instead of an empty "Volume —". Volume is shown whenever there is any kg.
- **Volume unit.** It moved into the stat label ("VOLUME · KG"). The number is sized by its tile (`cqi`, with a `vw` fallback), so "1,23,456" fits a 360 px phone.
- **Stale data.** The router can reuse the Summary for another session, and the live query keeps the old result until the new one arrives. The screen waits for the new data, and the credits are keyed by the loaded session, so they restart with the right numbers (tested with a mutation).

### 2. MuscleMap: opt-in props only

- **`revealDelays?: Partial<Record<RegionId, number>>`.** Each listed trained region fades in over an unlit (`heat-0`) copy of itself at its delay, with a brief outline flash (stroke opacity pulse).
- **`glow?: boolean`.** A second, `aria-hidden` SVG holds only the clearly trained regions (step ≥ 2). It is blurred by CSS once and screened over the map. Only that layer's opacity animates: it rises over 900 ms, and the timeline never ends before that, so nothing jumps when the reveal props go (tested). RESEARCH §5 bans animating blur; it is never animated here.
- **Compatibility.** Without the new props the DOM is byte-for-byte the old one. A test checks that there are no styles, no extra SVG and no flash paths. Home, Workout and Progress are unchanged.
- **Reduced motion.** `.lit`, `.flash` and `.rising` join `.pulse` in both reduced-motion rule sets.

### 3. Volume equivalents (`src/core/fun/equivalents.ts`)

- **The table.** Thirteen familiar things, lightest first. Each weight is approximate and sourced in a comment, and every weight line says "approx" in the UI:
  - 1 L milk pouch, 1.03 kg
  - 5 L pressure cooker, 1.7 kg
  - atta bag, 10 kg
  - chawal ka bora, 25 kg
  - full LPG cylinder, 29.5 kg
  - Honda Activa 6G, 106 kg
  - Royal Enfield Classic 350, 195 kg
  - Bajaj RE auto, 362 kg
  - Maruti Alto K10, 770 kg
  - Tata Ace ("chhota haathi"), 865 kg
  - Mahindra Thar, 1,750 kg
  - Asian elephant, 4,000 kg
  - JCB 3DX, 7,500 kg

  The brief's suggested Alto (~730 kg) and auto (~350 kg) figures were replaced by the makers' published ones. Neighbours are at most 6× apart, so some object always gives a count of 2–12 between about 2 kg and 90 t (property test).

- **Choice.** Deterministic. Among objects giving a count in the sweet range 2–12 (else 1.5–30), an FNV-1a hash of the session id picks one. The line varies from session to session but never changes for one session, and the screen and the card always agree. Above the table's reach the heaviest object is used; below it, the next branch.
- **No kg.** Reps become cricket: an over is 6 balls, a T20 innings 120 (Laws of Cricket / ICC), for example "Aaj tumne 23 over ka spell daala 🏏". Holds become "2-minute" Maggi, labelled approx. A very short session gets a small honest line ("Aaj 5 reps. Har ek gina gaya"), never a fake big number. Nothing logged gives no line. Every branch is tested; coverage of `src/core/**` holds.
- **Hinglish agreement.** Feminine things (gaadi, scooty) take "utha li", the rest "utha liye".

**Sources** (checked 2026-12-03; weights are approximate by design):

- Royal Enfield, "The 2026 Classic 350" brochure: kerb 195 kg.
- bajajauto.com, RE specifications: 362 kg petrol (377–398 kg for other fuels).
- Maruti Suzuki Alto K10 brochure: 769–784 kg.
- Honda 2Wheelers e-brochure, Activa: 106 kg.
- Tata Motors Ace product page: 865 kg petrol.
- Cars24 and Bajaj Finserv spec listings, Mahindra Thar: 1,660–1,845 kg. Mahindra publishes no single figure.
- Smithsonian's National Zoo, Asian elephant: 2,750–5,420 kg.
- Tractor Junction, JCB 3DX Plus: 7,510 kg (dealer listings give 7,300–8,200 kg).
- IndianOil Indane: 14.2 kg net. The tare is about 15.3 kg and is stamped on each cylinder.
- University of Guelph, Dairy Science and Technology eBook: milk is 1.027–1.033 g/mL.
- Retail listings, Hawkins CL50: about 1.7 kg without the carton.

### 4. The story card (`src/ui/share/`)

- **Layout.** A pure function, `layoutStory(input, measure)`, returns draw ops; `draw.ts` only paints them. The text measurer is injected (canvas `measureText` in the app, a fake in tests), so every position, colour, wrap and cut is unit-tested in Node. The card's palette is a copy of the tokens, and `scripts/storyPalette.test.ts` keeps it equal to `tokens.css`.
- **1080 × 1920, on brand.** From the top:
  - pure black with pink and gold radial glows and a little seeded grain;
  - the real brand mark (the heart and dumbbell from `public/icon.svg`) and "FitAashiq · by AawaraAashiq";
  - the kicker, the day's name (shrunk to fit) and the date;
  - the muscle heat figure from `paths.ts` via `Path2D`, front and back, with the empty viewBox margins cropped and a shadow glow under hot regions;
  - three big stats;
  - the fun line with its approx note;
  - a tilted, double-ruled gold "NAYA RECORD" stamp with worn-ink specks, and up to three records (+N more);
  - the love line in Instrument Serif. It goes on one line if it fits at 56 px or more, else on two balanced lines.

  Everything sits in Instagram's safe area (y 150–1770). A busy card gives up detail, least important first, rather than shrink the figure below 420 px or spill into the reply bar: the love line goes to one line, then fewer records are listed (the rest counted in "+N aur"), then the fun line's note goes, then a single record is listed. Cuts land on word breaks. The safe-area test runs on the busiest inputs, including 12 records.

- **Fonts.** `document.fonts.load()` is awaited for both self-hosted faces (`font-src 'self'`, precached) before drawing. If a face can't load, the card still renders in the fallback face rather than failing: `Promise.allSettled` is used, and this is tested.
- **Preview first.** "Story share karo" opens a sheet showing the exact image (the canvas itself), then "Share karo" or "PNG download karo".
  - _Why two taps._ The person sees what they're about to post, since it shows their training. And `navigator.share` needs transient user activation, which a long render after the first tap could outlive, especially on Safari. The share is called straight from a fresh tap on a file that already exists.
  - _Share and download._ With Web Share Level 2 (`navigator.canShare({ files })`) the PNG file itself is shared, with nothing else attached, because some targets drop files when text rides along. Otherwise, or when the share fails for any reason but the person cancelling, the PNG is downloaded and a toast says so. Cancelling the share sheet is not an error. All branches are tested (`deliver.test.ts`, `StorySheet.test.tsx`).
- **CSP: unchanged.** Canvas drawing needs no policy. The preview is the `<canvas>` element, not an `<img src="blob:…">`, so `img-src 'self'` stays as it is. The download is an anchor to an object URL: a download, which `img-src`/`connect-src` don't govern. The e2e spec runs it on the production build under the meta CSP and asserts zero violations. There is no network: the only fetches are the app's own lazy chunk and CSS, and the e2e asserts no foreign requests.
- **Lazy.** The sheet and everything under it (layout, draw, deliver, render) are a separate chunk, `StorySheet`, fetched by `import()` on the first tap. The e2e checks that it is not requested before then. The filename (`fitaashiq-YYYY-MM-DD-<day>.png`, local time) is computed inside the lazy chunk.
- **Love line on the card.** It is the summary's own line. In a history review, which picks no line, one `workout_done` line is picked at share time. That advances that moment's rotation by one, a deliberate and harmless side effect.

### 5. Numbers

- **Initial JS:** 155,937 → about 156,170 B gzip (about +235 B; the limit was +512). This is the MuscleMap props.
- **Summary chunk:** 1.9 → 6.0 KB gzip.
- **StorySheet chunk:** 5.2 KB gzip, lazy.
- **Initial CSS:** 7.5 → 7.1 KB. Rollup now puts Button, Layout and Sheet CSS (and the small Icon, haptics and motion modules) in shared chunks because a second lazy chunk uses them. It is the same code in a few more small, precached files.
- **Frames:** at 6× CPU throttle, median and p95 frame time are 16.7–16.8 ms through the whole reveal, with a worst frame of 33 ms (production build, headless Chrome).
- **PNG:** about 1.9 MB. Smooth gradients compress poorly in PNG, which Instagram accepts.

### 6. Not done, and risks

- **Copy bank.** No changes. The card's love line reuses `workout_done` / `streak_kept`. A new moment would have broken the copy test's moment count, which another workstream also touches.
- **Emoji.** These render with the system emoji font, on screen and on the card. 🛺 needs Emoji 12 (Android 10+), and on an older phone it shows as a box. The text still reads correctly.
- **Approximate weights.** They are approximations by design. Three come from third-party listings rather than makers: Thar, the pressure cooker and the JCB.
- **Web Share with files** works on Android Chrome and iOS Safari 15+. Firefox and some desktops get the download path.
- **The credits roll** moves the page by itself for about 1.5 s. It stops at the first touch, key or wheel and never runs under reduced motion. If testers find it unwelcome, deleting the `data-roll` attributes removes it.
- **Review.** A fresh reviewer read the whole diff cold. It found 2 medium and 5 low issues, all now fixed with tests:
  - the touch ghost click;
  - one failing font killing the card;
  - busy cards spilling out of the safe area;
  - stale data on a reused Summary;
  - a glow jump at the end of short reveals;
  - a kg figure in an imperial note;
  - old Safari fallbacks.
- **Shared-file hand-off for the integrator.** New files only, outside the owned list:
  - `scripts/storyPalette.test.ts`: a Node test that reads `tokens.css`, the same way as `contrast.test.ts`.
  - `e2e/share.spec.ts`.
