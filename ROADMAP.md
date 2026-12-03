# Roadmap and hand-over notes

This file is the shared memory between work sessions (people and Claude).
Read it before starting, and update it before you stop.

## Rules

- **Branch**: work on `main` and push there; GitHub Pages publishes `main` automatically (about 1–2 minutes). The owner asked for `main` only.
- **Other sessions push too**: always `git fetch origin main` and fast-forward before you start.
- **Both languages**: every visible string goes through `t('中文')` in `js/i18n.js` with an English entry; lists in `js/catalog.js` are `[中文, English]` pairs. Two READMEs: `README.md` (English) and `README.zh-TW.md` (中文) — keep them in step.
- **Offline cache**: when you add or rename a file the app loads, add it to `SHELL` in `sw.js` and raise the number in `CACHE` by one. Edit that line with the Edit tool or a Python replace; a `sed` command once deleted it.
- **Test before you push**: `node tools/test/smoke.mjs` must print all checks passed (read the FAIL lines, not only the last line; push only after a full pass), and `node tools/test/a11y.mjs` must report 0 findings when you change colours or controls. Add a check when you add a feature.
- **Videos**: Mandarin (Taiwan or mainland) or English only; no Cantonese videos (owner, 2026-12-03).
- **Content**: anatomy and exercise text is written from standard textbooks by AI and has not been reviewed line by line by a clinician. Do not present it as verified. Do not invent YouTube IDs: only use URLs that appeared in real search results.
- **Commits** end with the Co-Authored-By and Claude-Session lines from the session's system reminder.
- **Reports** to the owner: Traditional Chinese, simple words, result first, say what was and was not tested.

## Card version (Claude Artifact)

The owner also has a private card: <https://claude.ai/artifact/P5Rw4i5q68E27RhRbB46rz>

```bash
python3 tools/build-card.py <scratchpad>/artifact     # prints the file list
```

Then publish `<scratchpad>/artifact/body-decomposition.html` with the Artifact tool,
`url` = the card above, `root` = `<scratchpad>/artifact`, `files` = the printed list.
To test the card locally first, serve `<scratchpad>/artifact` and open `index.html`.

## Done

- 3D model: BodyParts3D (934 meshes) + Z-Anatomy extras (202 meshes: ligaments, retinacula, menisci, joint lips, 85 peripheral nerves) = 1,136 meshes, 658 structures.
- Layers, peel, opacity, side filter, hide / fade / isolate / undo / show all, search (incl. clinical abbreviations and disc levels), regions, X-ray, section plane, exploded view, labels, hover names, screenshots, share links, saved views, notes, offline cache, light/dark.
- Info cards in Chinese and English for every structure: origin, insertion, action, innervation, blood supply, clinical note; origin/insertion painted on bone.
- Groups: 32 functional muscle groups, 8 ligament groups, 33 nerves (drawn in yellow), spinal roots C1–S5.
- 29 animated joint movements with prime movers, helpers and antagonists.
- 53 training exercises (scapular depression added 2026-12-02; 46 animated; the 6 face / jaw / breathing / hand / foot ones added 2026-12-02 pulse the working muscles, the Shaker head lift moves); muscles used, how-to steps, common mistakes, 196 YouTube videos playing inline (banded side step, adductor ball squeeze and finger-band videos added 2026-12-02).
- Muscle "Train" view: movements it takes part in, exercises that train it, synergists, antagonists, and 32 stretches (steps, cautions, 115 videos) matched to the muscle.
- Every exercise has an easier and a harder version (data/src/progressions, merged into data/guides.json), shown in the how-to and on the home exercise sheet.
- Palpable bony landmarks (2026-12-02): 52 bones carry 144 landmarks (C7, T1, T3, T7, T12, L4, L5, ribs 1, 2, 11, 12, more carpals and skull bones added in the second round) (`data/src/landmarks.json` → `data/landmarks.json`, checked by `tools/02-build-data.mjs`), each with its name in both languages, one sentence on how to find it, and buttons for the muscles, tendons and ligaments attached there. Shown on a bone's card under "Bony landmarks you can feel". "Mark it on the model" (all 144) puts a yellow dot and the name on the bone and flies the camera there, and "Show all on the model" puts numbered dots for every landmark of the bone (numbers match the list; names would cover each other); the spot is worked out in the browser (`landmarkPoint` in `js/attach.js`) as the bone surface touched by the most attached structures, with an optional `near` hint (top / bottom / front / back / medial / lateral, or two words such as `bottom back`: the end of the bone first, then the side of that end) in the source file where that picks the wrong end; a landmark with nothing attached (26) is placed from its hint alone.
- Palpation tours (Regions panel, 2026-12-02): 9 areas (shoulder 9, elbow 6, wrist and hand 20, pelvis and hip 10, knee 11, ankle and foot 22, spine 17, head and neck 28, chest 15 landmarks), defined as bone + name filter in `TOURS` (`js/catalog.js`). A tour is a mode with its own exit button: the bone is shown solid, other bones faint, muscles almost clear; each step puts the dot and name on the model, flies there, and shows the how-to sentence, the attached structures and Previous / Next. Every step of every tour has been walked in the headless browser (dot shown on each step when the camera has finished flying). A bone card has "Start the palpation tour here: …" for every tour containing that bone (humerus, femur, tibia, fibula, radius, ulna and sacrum are in two); it opens the Regions panel at that bone's first landmark.
- Compare: when exactly two different structures are selected, the info panel shows a side-by-side table (muscles: origin, insertion, action, nerve, blood supply; others: summary and key points). "Compare with another" on a card turns on multi-select.
- Links to one exercise or stretch: `#ex=<id>` / `#st=<id>` (plus `lang`), from a "Share a link" button on each; hidden in the Claude card. Fix on the way: on desktop the start-up code opened Layers after a shared link, hiding the linked card.
- Home exercise sheet (Tools): exercises and stretches added from their cards; print view (`#print-sheet`, print-only CSS) and copy as text. Printing is hidden in the Claude card, which cannot print; copy works there.
- Empty search box lists the last 8 structures, exercises (`ex:<id>`) and stretches (`st:<id>`) opened (stored on the device; can be cleared).
- Tools shows "Add to home screen" when the browser fires `beforeinstallprompt`, and written instructions on iPhone; hidden in the Claude card and when already installed.
- Screen readers: selecting a structure is read out (name + one-line summary) through a single `#sr-status` live region; the panel itself is no longer a live region (it used to read the whole panel on every change).
- Quiz: name it / find it / which nerve / which movement / mix / flashcards / bony landmarks (a yellow "?" dot on a bone, pick its name from four — other landmarks of the same bone first, then of the same region; after answering the dot shows the name and the card the how-to-find sentence; asks bones only, the area filter applies) / tap the landmark (name shown, tap the bone: right within 2.5 cm of the estimated point, a third of the bone's size on small bones; on midline bones the mirror point counts too; the answer shows your tap and the landmark with the distance in cm) (flip, then "I knew it" / "Not yet", which feeds "My misses"), ranges, best score, "my misses".
- `tools/test/smoke.mjs` end-to-end test; `tools/test/perf.mjs` performance probe; `tools/test/a11y.mjs` accessibility audit (0 findings since 2026-12-02: light-theme accent darkened to #0a6fb8 and warning colour to #8a5a00 for 4.5:1 text contrast); `tools/build-card.py` card builder.

## To do (top = next)

1. [ ] **Videos still missing** (searched three times on 2026-12-02; the third search added a Chinese inner-thigh video for the adductor squeeze, `xnIkMu6R_tg`, and a physiotherapist's thoracic-rotation video for the open-book stretch, `a4TlFx5WNrc`): Chinese single-arm bench press and standing single-arm shoulder press (current zh videos are two-arm / kneeling / kettlebell); Chinese videos for wrist curl, reverse wrist curl (only a Cantonese 6-exercise compilation, `seTU7Ojr28U`: the owner said no Cantonese videos on 2026-12-03), isometric neck extension and side-bend, cross-body shoulder stretch; Shaker head lift (no Taiwan video found). Accept English only; do not add Cantonese videos (owner, 2026-12-03).
2. [ ] **Performance on real phones** (owner needed): headless measurements (`node tools/test/perf.mjs`): default view 834 draw calls / 1.0 M triangles, every layer on 1,136 / 1.35 M; the app only redraws when something changes. Since 2026-12-02 the picture is drawn at pixel ratio 1 instead of 2 while the camera moves and sharp again 0.2 s after it stops; headless Chromium cannot show whether this helps. If phones still stutter while rotating, next steps: merge the meshes of hidden layers out of the scene, or merge small parts per layer into fewer draw calls (keeping picking per part).
3. [ ] **Asked the owner** (2026-12-02 12:10) whether the landmark text and tours are useful before adding more (e.g. tours for the pelvic floor or the TMJ); no answer yet. (The Cantonese video question is answered: no Cantonese.)

## Known limits

- Content fixed on the owner's word (2026-12-02): iliacus root levels L2–L3 → L2–L4; humeral head of flexor carpi ulnaris C7–C8 → C7–T1 (now matches the ulnar head); piriformis figure-4 stretch described with abduction instead of adduction. Flexor digitorum superficialis was left at C7–T1 (both heads already agree, the common textbook version; some books give C8–T1). Root tags (`rt`) follow automatically, so L4 now lights iliacus and T1 the humeral head of flexor carpi ulnaris.

- All 219 muscles appear in at least one of the 53 exercises (scapular depression, added 2026-12-02, covers subclavius).
- Flaky smoke check found and fixed (2026-12-02): "lower resolution only while moving" failed when one frame took longer than the 0.2 s settle time (slow headless rendering, and slow phones), so the camera counted as still. The camera now counts as moving if it changed at any time since the previous frame.
- Intermittent smoke failure in the quiz (2026-12-02 08:05 and 09:25), **fixed 09:40**: the "which nerve / which movement" question picked its shown right answer with a random index inside `find()`, re-rolled for every item, so for a muscle with two or more right answers it could miss all of them (`mine` undefined, the question never appeared; about 1 start in 50). A loop of 80 starts now has no failure. The smoke test still prints the panel and page errors if answer buttons are missing.
- Landmark dots are estimates from the model, checked by eye on their position inside each bone's box (top/bottom, front/back, inner/outer), not by a person looking at each one. The fifth metatarsal tuberosity and the lateral malleolus used to sit on the inner side of their bone (the ligaments attach there); since 2026-12-03 their hints are `back lateral` and `bottom lateral`, which puts them on the outer side (checked: 0.15 and 0.12 across the bone's end, 0 = outermost). Known rough ones: on midline bones (sternum, jaw, skull) the dot is on the right half. The 26 landmarks with no attachment are placed from a direction hint alone, so they are the roughest (for example Lister's tubercle is simply the back of the radius's lower end). On 2026-12-03 all 26 were looked at in screenshots (bones only, dot shown); four were moved with a longer hint: supraorbital margin (`front bottom lateral`, was mid-forehead), frontal eminence (`front top lateral`, was on the midline), parietal eminence (`lateral top`, was near the lower edge) and the femoral condyles at the joint line (`bottom medial`, was in the notch between the condyles). The other 22 looked right for their bone end and side. The 118 landmarks with attachments are being checked the same way: numbers 0–23 in list order (clavicle to the first metacarpal) looked right; 24–117 are next (screenshot script: bones-only peel, then "Mark it on the model" for each). That check found a camera problem, fixed on 2026-12-03: the view came out of the bone surface, so for a spot on the inner side of a limb bone (posterior border of the ulna) the camera sat behind the hip bone. `landmarkViewDir` in `js/attach.js` (used by the card, the tours and both landmark quizzes) now never looks from the body's midline side on a paired bone. The sphenoid "pterygoid process region" is felt from inside the mouth (a reference point, not surface palpation); the C7 and L4/L5 transverse processes are deep and hard to feel (the text says so).
- Landmarks: the model has no patellar ligament, so the tibial tuberosity and the apex of the patella list no attachment; Lister's tubercle, the ulnar styloid and the anatomical snuffbox list none either. On the cuboid only tibialis posterior is listed (flexor hallucis brevis left out). The text was written by AI from standard palpation textbooks and has not been checked by a therapist.
- Tap-the-landmark quiz: the camera shows the whole bone from the side the landmark faces (blended with the usual outward view; since 2026-12-03). Measured headless over 40 random questions: the landmark was in sight at the start in 35 (was 26); the rest (for example the angle of the jaw, the pterion, deep transverse processes) still need the user to turn the model. The tolerance is only as good as the estimated dot (see the landmark limits above). Tested headless by tapping the projected dot (11 of 12 right before the midline fix; the miss was the other angle of the jaw, now accepted), not on a touch screen.
- Quiz "which movement" only knows the 29 joint movements, so it covers 76 muscles; "which nerve" covers every muscle with a nerve tag (219).

## Waiting for the owner

- **Old branches** can be deleted on GitHub (all merged into `main`): `claude/3d-anatomy-layers-p1keq1`, `gh-pages`, `always-visible-exit`, `exercise-motion`, `ligaments-nerves`.
- **Real phone test** and a look at a few YouTube videos (they were picked from titles; nobody has watched them).
