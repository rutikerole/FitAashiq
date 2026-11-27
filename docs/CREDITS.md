# Credits & licences

FitAashiq ships **no third-party media** apart from two open-licensed fonts. Everything else that users see was made for this project.

## Fonts (bundled, Latin subset only)

| Font                                          | Use                            | Licence                                          | Source                                                                                                                                                          | Files in repo                                                                                                  |
| --------------------------------------------- | ------------------------------ | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Bricolage Grotesque** (variable, opsz/wght) | Display: headings, big numbers | SIL Open Font License 1.1, no Reserved Font Name | © 2022 The Bricolage Grotesque Project Authors, https://github.com/ateliertriay/bricolage, via the `@fontsource-variable/bricolage-grotesque@5.3.0` npm package | `src/ui/fonts/bricolage-grotesque-latin-opsz-normal.woff2`, licence: `src/ui/fonts/OFL-BricolageGrotesque.txt` |
| **Instrument Serif** (italic)                 | The "love-letter" copy lines   | SIL Open Font License 1.1                        | © The Instrument Serif Project Authors, https://github.com/Instrument/instrument-serif, via `@fontsource/instrument-serif@5.3.0`                                | `src/ui/fonts/instrument-serif-latin-400-italic.woff2`, licence: `src/ui/fonts/OFL-InstrumentSerif.txt`        |

The font files are unmodified copies of the Fontsource Latin subsets. The OFL permits bundling them with software, provided the licence travels with them (it does), and they are not sold on their own.

UI body text uses the device's system font (Roboto on Android, San Francisco on iOS), so nothing is downloaded for it.

## Original work (made for FitAashiq)

- **App icon and logo:** a heart with a dumbbell cut-out, drawn in SVG (`public/icon.svg`). PNG sizes are rendered from it by `scripts/make-icons.ts`.
- **UI icons:** 24 × 24 stroke icons hand-authored in `src/ui/components/Icon.tsx`. No icon library was used.
- **Muscle map:** a stylised front/back anatomical figure. Path data was hand-placed and authored for this project (`src/ui/muscle-map/paths.ts`). It is not copied from any body-map library.
- **Exercise demos:** a parametric 2D figure rig and per-movement key poses (`src/ui/demo/`). Nothing is traced or copied from video.
- **PR celebration:** canvas particles and CSS motion (`src/modules/gym/components/PRCelebration.tsx`).
- **Rest-timer chime:** synthesised at runtime with the Web Audio API. No audio files.
- **Copy bank:** 355 Hinglish lines written for FitAashiq (`src/core/data/copy.ts`). There are no song lyrics, and film references are limited to short, famous phrases used as puns.
- **Exercise library:** 168 exercises (`src/core/data/exercises.ts`). Names are standard gym terminology; the form cues and common mistakes are original wording. Muscle-region weights were derived from the literature cited in `docs/RESEARCH.md` §B.
- **Health screening questions:** original wording (`src/modules/gym/screens/Onboarding.tsx`) that follows the published ACSM 2015 screening logic. **The PAR-Q+ is deliberately not reproduced**: its terms require written permission for use in apps (see `docs/RESEARCH.md` §A.11).

## Open-source code dependencies

Runtime libraries are bundled into the app. Each keeps its own licence (all permissive):

| Package                             | Licence    |
| ----------------------------------- | ---------- |
| react, react-dom                    | MIT        |
| dexie, dexie-react-hooks            | Apache-2.0 |
| valibot                             | MIT        |
| workbox-precaching, workbox-routing | MIT        |

Development-only tools (Vite, TypeScript, ESLint, Prettier, Vitest, Playwright, fast-check, Testing Library, jsdom, fake-indexeddb, vite-plugin-pwa) are not shipped to users.

## Research sources

All scientific, UX, design, stack and legal sources are cited inline in [`docs/RESEARCH.md`](RESEARCH.md).
