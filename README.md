# Body Decomposition | 3D layered musculoskeletal atlas

**English** | [繁體中文](README.zh-TW.md)

**Live site: <https://ultralabed.github.io/Body-Decomposition-/>**

A 3D model of the human body that you can rotate with a finger, peel layer by layer, and tap to read about
every muscle and bone. It is made for physical therapy study and patient education.
It runs in the browser with nothing to install, on phones and computers (hold a phone sideways and the panel moves to the left side, so the model stays in view; on a phone with a notch everything keeps clear of it). The interface and all descriptions
come in **English** and **Traditional Chinese**; switch at any time with the `EN` / `中` button at the top.

- **1,136 selectable structures**: 424 muscle parts, 231 bones and teeth, 100 ligaments and retinacula, 85 peripheral nerves, plus cartilage, menisci, intervertebral discs, organs, heart and vessels, and the brain.
- **A real anatomical model**: from [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/) (The Database Center for Life Science, Japan).
  The ligaments, menisci, joint lips and peripheral nerves come from [Z-Anatomy](https://www.z-anatomy.com) and are fitted onto the same skeleton.
- **All 658 kinds of structure are described in both languages**: a plain one-sentence summary, origin, insertion, action, innervation, blood supply and a clinical note.

## Open it

**GitHub Pages**

The address is <https://ultralabed.github.io/Body-Decomposition-/>.

The code lives on the `main` branch, and the site is published from the root of `main`:
**Settings → Pages → Source**: choose *Deploy from a branch*, branch `main`, folder `/ (root)`.
Every push to `main` republishes the site automatically; it takes a minute or two.

**On your own computer**

```bash
git clone https://github.com/ultralabed/Body-Decomposition-.git
cd Body-Decomposition-
python3 -m http.server 8000
# open http://localhost:8000 in a browser
```

There is no `npm install` and no build step. (Double-clicking `index.html` does not work: the browser blocks
the model files unless the page comes from a small server like the one above.)

## Features

| Feature | What it does |
| --- | --- |
| Rotate / zoom | One finger rotates, two fingers zoom and move; front, back, left and right buttons; double-tap to fly in |
| Peel | Skin → superficial muscles → intermediate muscles → deep muscles → bones, one tap each |
| Layers | 9 layers, each with its own switch and opacity; show only the left or right side |
| Selection tools | Hide, fade, isolate, fade the rest, multi-select, undo, show everything |
| Info card | Name in both languages, plain summary, origin, insertion, action, innervation, blood supply, how to feel it contract (123 muscles), clinical note, spoken English name, personal notes |
| Compare | Select two structures (or tap "Compare with another") to see origin, insertion, action, nerve and blood supply side by side |
| Bony landmarks | A muscle's card lists the landmarks it attaches to (tap one to see it on the bone). A bone's card lists the landmarks you can feel through the skin (145 on 52 bones: ASIS, greater trochanter, acromion, medial epicondyle, malleoli, C7 and the spinous processes, the 12th rib…), how to find each one, buttons for the muscles attached there, "Mark it on the model" to put a yellow dot on the spot, "Show all" for numbered dots of every landmark on that bone, and a button to start the palpation tour of that area there (an estimate from where the attached muscles touch the bone) |
| Origin / insertion maps | Paints the bone where the muscle attaches: red for origin, blue for insertion |
| What's new | The top of Tools lists the latest additions; each row takes you there |
| Search | English or Chinese, for example `biceps` or 「二頭」; bony landmarks too (`ASIS`, `Lister`, 「髂前上棘」): picking one opens the bone's card and marks the spot; muscle groups and everyday names too (`rotator cuff`, `quads`, `hamstrings`, `calf`, `kneecap`, 「股四頭」, 「腹肌」): a group row lights up the whole group; parts of the body too (`wrist`, `lower back`, 「脖子」, 「腳踝」): a region row turns the camera there; exercises, stretches, joint movements and spinal roots too (`squat`, `pushup`, `hamstring stretch`, `dorsiflexion`, `C5`, 「深蹲」, 「拉筋」, 「肩外展」): the row opens that exercise, stretch, movement or root card; feature words (`quiz`, `palpation`, `myotome`, `x-ray`, 「測驗」, 「觸診」) open the panel that holds them; everyday names of body parts work too (「腋下」, 「後腦勺」, 「太陽穴」, 「腳背」, 「膝窩」, `armpit`, `back of head`, `pinky`), and gym words for muscles (「馬甲線」, 「人魚線」, 「蝴蝶袖」, `six pack`, `obliques`, `hammies`, `love handles`); words typed the everyday way still work (`biceps muscle`, `squats`, `knee pain`, 「膝蓋痛」, 「核心訓練」: the search tries again without the plural or the extra word), and so do how-to and which-muscle questions (「深蹲怎麼做」, 「硬舉的正確姿勢」, 「深蹲練哪裡」, `how to do push ups`, `what muscles does squat work`: the exercise or stretch itself; 「彎手肘的肌肉」, `elbow flexors`, `muscle that bends the elbow`: the joint movement, which lights its prime movers; 「手舉不高」, `can't raise my arm`: the shoulder), and a stretch asked for by muscle, place or activity lists the stretches first (「伸展梨狀肌」, 「脖子伸展」, 「跑步伸展」, 「跑步後伸展」, 「重訓後伸展」, `chest stretch`, `stretch my calves`, `stretch after running`; 「腿後伸展」 is still the back of the leg; not with a pain word, 「腰痛伸展」 is the back; 「腿伸展」 and 「背伸展」 stay the exercises); exercises asked for by place come first the same way (「練臀」, 「強化膝蓋」, 「練核心」, `glute exercises`, `core exercises`, `chest workout`: the exercises listed with the massage zones there, the core ones for core or abs; none with a pain word); numbness (「手麻」, 「腳麻」, `pins and needles`, `numb fingers`) shows one line first — numbness usually involves a nerve, see a doctor first if it lasts or comes with weakness — then the common conditions in the app where numbness is usual for that place (hand: carpal tunnel, cubital tunnel, thoracic outlet; leg: sciatica, piriformis syndrome, disc herniation), never one guess; 33 common conditions by name (`tennis elbow`, `frozen shoulder`, `carpal tunnel`, `sprained ankle`, 「網球肘」, 「五十肩」, 「媽媽手」, 「落枕」), also inside a sentence (`cramp at night`, `what helps sciatica`, 「半夜腳抽筋」, 「落枕怎麼辦」, 「搬東西閃到腰」, with the body part's rows after it): the row lights up the structures usually involved and the Info panel adds one plain sentence — where it is, not a diagnosis; the massage gun too (`massage calf`, `sore neck`, `tight hamstrings`, `massage piriformis`, `swimming`, 「按摩小腿」, 「脖子酸」, 「腰酸」, 「跑步後酸痛」, 「脖子緊」, 「大腿後面緊」, 「跑完步」, 「打完球」, 「爬樓梯」, 「跳繩」, `after running`, `stairs`, `jump rope`, `after workout` (the "Sore?" view), posture words and other long sitting (「圓肩」, 「駝背」, 「烏龜頸」, 「圓肩駝背怎麼辦」, 「開車」, 「滑手機」, 「上班族」, `rounded shoulders`, `slouching`, `text neck`, `how to fix bad posture`, `sitting all day`, `driving`, `gaming`: the zones for a day at a desk, and the stretches or exercises of those zones with a stretch or exercise word; with a pain word, 「圓肩痛」, the shoulder instead), and whole sentences such as 「打電腦肩膀酸」 or `tight hips from sitting` (the body part first, then the activity; no guess when the sentence names anything on the Basics' "keep off" or "ask a doctor first" lists, such as an operation, an injury, a fever, swelling, numbness, a pregnancy or diabetes); 「肩頸痛」, 「後腰痛」 or `buttock pain` list the body area and then the zone, with no sore-place or after-sport advice for a pain; 「小腿抽筋」, 「腰好痛」, `my back hurts` or `my wrist hurts when typing` are read the same way; 「酸」 or `tight` alone opens the "Sore?" view, 「抽筋」 alone asks where, and so does a sport or a place of work with a pain and no body part, 「跑步痛」 or `swimming pain`): with a word for massage or soreness the massage zones and the "where is it sore" lines come first, a muscle's name finds the zone it lies in, and a plain body part (`calf`, 「小腿」) lists its zone after the structures — `pain` is left out on purpose and still leads to the structure, and a muscle with no zone (the scalenes at the front of the neck) gets no massage row; a search for something the model does not have (limb arteries, the patellar ligament, bursae) says so; an empty search box offers ten example words (one of each kind) and lists the last 8 structures, exercises, stretches and massage zones you opened; when a row opens a panel, the camera frames what it lit in the part of the screen the panel leaves free (on a phone, above it) |
| Regions | 12 quick jumps (shoulder, elbow, back, hip, knee, ankle…), with an option to show only that region; 8 muscle palpation tours (shoulder, arm, hand, hip and thigh, leg and foot, head and neck, face, trunk; 72 steps) that light one muscle at a time with what to ask the person to do to feel it (a muscle's card can start its tour there); palpation tours that walk through the bony landmarks of an area (knee, shoulder, spine, the bony frame of the pelvic floor, the jaw joint…) one at a time, with the spot marked on the bone and how to find it |
| Muscle groups | 32 functional groups (rotator cuff, core, quadriceps, hamstrings…) and 8 sets of ligaments (knee, ankle, hip, shoulder, elbow and wrist, spine, pelvis, retinacula); the same panel lists muscles by nerve and by spinal root, and 33 common conditions by part of the body (tennis elbow, frozen shoulder, carpal tunnel, ankle sprain…): picking one lights up the structures usually involved, with one plain sentence about where it is — not a diagnosis |
| Nerves and roots | 33 peripheral nerves and the spinal roots C1–S5: tap one to light up every muscle it supplies (its myotome); a root also shows a small card with its key skin point, key movement and reflex (C5: outer elbow, bending the elbow, biceps reflex), and a yellow dot on the model roughly at that skin point. For a nerve, its own path is drawn in yellow through those muscles |
| Helpers and opponents | Each muscle card lists its synergists, its antagonists and the movements it produces, each with a play button |
| Joint movements | 29 animated movements (shoulder, elbow, wrist, hip, knee, ankle, trunk, neck, squat) that highlight prime movers (gold), helpers (teal) and antagonists (violet) and give the normal range of motion |
| Training exercises | 53 exercises in five groups (my training, lower body, upper body, core and neck, face jaw and swallowing — including facial palsy, TMJ and Shaker swallowing exercises): main movers in gold, helpers in teal, stabilisers in blue. Every one of the 219 muscles appears in at least one exercise |
| Home exercise sheet | Add exercises, stretches and massage gun zones to a sheet (all the zones of a sore place or an activity go on with one press in the "Sore?" view; a zone keeps the wording it was added with, yourself or a helper, and the sheet gives its position, path, time and what to keep off), then print it (steps, common mistakes, blank lines for reps and sets, a link back to the site) or copy it as text for a message (each item with a link that opens straight on it). Each exercise, stretch and joint movement also has a "Share a link" button that opens straight on it |
| How-to and videos | Every exercise has step-by-step instructions, common mistakes, an easier and a harder version, and YouTube tutorials in English and Chinese that play inside the page, plus a button to search YouTube for more |
| Movements and training for a muscle | Tap a muscle, then **Train**: the joint movements it takes part in, the exercises that train it most directly, the ones that also work it, and its synergists and antagonists, and how to stretch it (32 stretches with steps, cautions and videos) |
| Massage gun | The **Massage** tab has four views (it opens on the one used last; `#massage=plan` or `#massage=sore` at the end of the address opens one directly, and the installed app offers both as shortcuts on its icon). **Basics**: six steps, how it goes with exercise (about 30 seconds per muscle before, 1 to 2 minutes after), which head to use, where never to use it, and when to ask a doctor first. **Zones**: the body in 20 zones; tap one and its muscles light up and the camera turns to where they can be seen (the sole from below, the lower back and the lats from behind, the outer hip from the side), with the position, the path of the gun, how long, what to keep off, the stretches to follow with and the exercises that train it. Each zone has a countdown: press **Start timer**, one beep says change sides, two beeps say both sides are done (the screen stays on while it counts). With **Spoken cues** switched on (off at first), the phone's own voice also says where to get into position, "Start", "Now the other side" and "Next zone", for when the screen is out of sight (it picks a Taiwan Mandarin voice if the phone has one, else another Mandarin voice, never a Cantonese one; if the phone has no voice for the language, or the browser cannot speak, a message says so when the switch is turned on, and the beeps still sound; Stop, Pause or the switch turned off silence it at once, mid-sentence). **Pause** keeps the seconds left on that side, however long you stop, and **Resume** goes on from there; in a day's run, **Skip** leaves a zone and goes straight to the next. Each zone also has its own share link, which opens straight on that zone with the wording you had chosen (yourself or a helper). **Sore?**: 13 sore areas and 8 activities (running, cycling, ball games, swimming, weights, a day at a desk), each with the zones to treat, the first one marked; all of them light up, seen from where the first one shows (for the sole and heel, from behind and below); **Time these N zones one after another** runs through the listed zones like a day of the plan, with Pause and Skip (on your own, a zone out of reach is left out; nothing is ticked); at the end all the zones light up again and the stretches for the zones just treated are listed. An activity (running, cycling…; not the day at a desk, which is no exercise) also has **Before exercise: 30 seconds a side**, the same run with the short time the basics give for before exercise, ending with a reminder to warm up instead of the stretches. The Basics view's "Before exercise" note has a button that takes you to that list of activities. Each sore place or activity also has a share link (**Share a link to this list**: it opens on that list, lit, in your wording — handy to send to the person who will do it for you). **5-day plan**: one set a day (6 to 11 minutes), five days for the whole body, with a tick per day that starts again every Monday (a button under the progress line jumps to the next day); **Start day N** times the whole day zone by zone (10 seconds to get into position, one beep to start, one beep to change sides, two beeps and the next zone opens with its muscles lit, three beeps at the end and the day is ticked: the last zone closes and the panel shows the tick, with that day's stretches listed under it (a ticked day has a **Stretch afterwards** button that opens the list: 4 to 7 stretches, each with its steps and videos); on your own, a zone out of reach is skipped; "stop" or opening another zone ends it; while any countdown runs the seconds are also shown as a large number, readable from an arm's length, and the row with that number and the buttons stays in sight in the panel while you scroll the text around it, on a phone too; the countdown goes by the clock, so if the screen goes dark or you switch to another app it has not lost time when you come back — an overdue side ends at once); **Print this plan** puts the whole plan on paper as one table (a row per zone: time for one side, head, what to keep off; under each day one line with the stretches to follow with; four weeks of tick boxes per day; the list of places never to treat) — one page in Chinese, on A4 or US Letter, two in English — and **Copy text** gives the same as plain text. Every zone is written twice, for doing it yourself and for a helper; the switch is at the top. Every exercise panel also names the zones that go with it (squat: front of the thigh, buttocks); a tap opens that zone. A muscle's own "Movement & training" view names the zones it lies in too (soleus: calf, 90 seconds a side; a muscle in no zone, such as the scalenes or the abdominals, says that it is left out because it is too deep, too small or badly placed for a massage gun). Searching "massage" or "sore" finds it too |
| Quiz | Eleven ways to practise — roots (a key movement with its muscles lit: which spinal root does it test?), feel and guess (a how-to-feel sentence with the name hidden: which muscle is it?), name it, find it on the model, which nerve supplies it, which movement it produces, which bony landmark a yellow dot marks, tapping a named landmark on its bone (the camera starts on the side the landmark faces), which muscle attaches at a named landmark, a mix, or flashcards (flip to see origin, insertion, action and nerve, then mark "I knew it" or "Not yet") — with a choice of range, a saved best score, and a "My misses" list that brings back what you got wrong |
| Section plane | Cut the body open left–right, top–bottom or front–back |
| Exploded view | Spread all the parts apart |
| X-ray mode | Make everything see-through |
| Language | Switch between English and Traditional Chinese at any time; add `?lang=en` or `?lang=zh` to the address to force one |
| More | Names on mouse hover, name labels, snapshots, share links and saved views (both bring back the picture as it was: hidden and faded parts, one side only, "only this region", layer opacity, X-ray, the section plane and the exploded view); pressed during an exercise or a joint movement, Share links to that item; a link opened while the app is already open is applied without a reload, light / dark, auto-rotate, an "Add to home screen" button where the browser supports it (instructions on iPhone), offline use; screen readers hear the name and a one-line summary of what you select |

Keyboard (computer): `/` search (`↓` `↑` walk through the results, `Enter` opens one), `H` hide, `T` fade, `I` isolate, `F` zoom in, `Ctrl+Z` undo, `Esc` clear the selection.

Without a mouse, the focus never falls back to the top of the page:

- A pressed button keeps the focus. A button that is gone leaves it in its panel, or on the 3D picture when the selection bar goes away.
- A search row opened with `Enter` sends the focus to what opened: the panel, or the name on the selection bar.
- A window keeps `Tab` inside, closes with `Esc`, and gives the focus back to the button that opened it.
- In a quiz, after an answer the focus is on **Next**, so `Enter` goes on. In a day's massage run it stays on **Pause** or **Skip** from zone to zone. While a countdown runs its row is stuck to the panel's edge; a control you reach with `Tab` or `Shift+Tab` is scrolled clear of it.

For a screen reader: a quiz speaks each new question with its number, the back of a flash card and the verdict ("Correct!" or the right answer). Panels, windows, the selection bar and the 3D picture have names. None of this has been heard through a real screen reader yet.

## Folders

```
index.html            the page
css/app.css           styles
js/main.js            start-up
js/core.js            3D engine: loading, colours, picking, camera, section plane, exploded view
js/ui.js              all panels and buttons
js/catalog.js         lists of layers, regions, muscle groups and joint movements
js/motion.js          joint movements (bend deformer)
js/attach.js          origin / insertion maps
js/quiz.js            quiz
js/i18n.js            language switch and the English string table
data/anatomy.json     basic facts for every structure (built from data/src)
data/text-zh.json     Chinese descriptions (built from data/src)
data/text-en.json     English descriptions (built from data/src/en)
data/guides.json      exercise how-to text and YouTube links (built from data/src/guides)
data/stretches.json   stretch how-to text and YouTube links (built from data/src/stretches)
data/landmarks.json   palpable bony landmarks (built from data/src/landmarks.json)
data/src/*.json       source files for the Chinese descriptions
data/src/en/*.json    source files for the English descriptions
models/*.glb          compressed 3D models (skeleton, muscles, everything else; extra = ligaments, joint cartilage and nerves)
vendor/               three.js
tools/                scripts that turn the BodyParts3D and Z-Anatomy source files into models/*.glb
sw.js                 offline cache (page, code and text from the network first, so a returning visitor gets the latest; the cached copy when offline)
```

## Testing

```bash
node tools/test/smoke.mjs          # end-to-end check in headless Chromium (needs Playwright); also checks that every text exists in both languages and the review sheets are current
node tools/test/perf.mjs           # draw calls, triangles and frame time for a few views
node tools/test/a11y.mjs           # unnamed buttons, text contrast (both themes) and keyboard reach
node tools/test/monkey.mjs         # presses random controls (repeatable by seed) and reports script errors (and, with --lang en, any text shown without English); --device landscape for a phone held sideways, --size 932x430 for another size
node tools/test/framing.mjs        # after a search row lights something: is it in sight, or behind a panel or bar? (desktop, phone, small phone, phone held sideways)
node tools/test/focus.mjs          # presses every button of the bars and the panels, and opens search rows, with the keyboard: does the focus fall back to the page? Also answers three questions of each kind of quiz (--lang zh, --size WxH, --max N, --quiz)
node tools/test/modes.mjs          # enters every mode, interrupts it 35 ways (13 of them searches, a sore-place row among them), presses what is left; reports script errors, and names the modes where an interrupt could not be done, with what was on screen; --device phone or landscape, --leave a,b / --only name to run a slice
node tools/test/fresh.mjs          # offline cache: after an update, does a returning visitor get the new version at once, and does the app open with the network off? (serves a temporary copy of the site, about 1 minute)
node tools/test/search-sweep.mjs --out after.json --compare before.json   # about 3,200 searches: everyday sore-place and posture words (also with a stretch word), every nickname of a body area, muscle group or structure, every common condition's names alone and in a short sentence, every exercise and stretch as a how-to and a which-muscles question, a stretch after seven activities; the first five rows of each, bony landmarks included; prints every result that changed since before.json (about 5 minutes)
```

Work notes, the to-do list and the rules for contributors are in [ROADMAP.md](ROADMAP.md); its older test-run entries are in [docs/checks-history.md](docs/checks-history.md).

## Editing the descriptions

Edit `muscles-*.json` or `other-*.json` in `data/src/` (Chinese) or `data/src/en/` (English), then run:

```bash
cd tools && npm install && node 02-build-data.mjs
```

## Rebuilding the models (rarely needed)

```bash
git clone --depth 1 https://github.com/Kevin-Mattheus-Moerman/BodyParts3D bp3d
cd tools && npm install
node 01-simplify.mjs ../bp3d/assets/BodyParts3D_data/stl ./cache 9   # 9 = about 9 mm² per triangle; smaller is finer
node 02-build-data.mjs
node 03-pack.mjs ./cache
```

The source model has about 26.3 million triangles (1.3 GB). After simplification it has about 1.22 million,
and those three GLB files total about 5 MB.

`models/extra.glb` (ligaments, menisci, joint lips and nerves; about 128,000 triangles, 1.7 MB) is built separately
from Z-Anatomy exports. BodyParts3D 3.0, BodyParts3D 4.0 and Z-Anatomy pose the limbs a little differently, so
each source bone is matched to the same bone here and every ligament or nerve point follows the bones next to it.
It needs Python with numpy and scipy:

```bash
git clone --depth 1 https://github.com/mhaney93/body-atlas     # Z-Anatomy exports: data-sources/z-anatomy
git clone --depth 1 https://github.com/ashemag/human-atlas     # BodyParts3D 4.0 bones: public/models
cd tools
node 04-dump-bones.mjs bones.json
python3 05-z-anatomy.py bones.json ../body-atlas/data-sources/z-anatomy ../human-atlas/public/models
node 02-build-data.mjs
```

## Review

`docs/review-palpation.md` lists every palpation sentence in the app (how to feel each muscle, how to find each bony landmark) with a checkbox each, for a therapist to read through. Regenerate it with `node tools/06-review-sheet.mjs`.

`docs/review-massage.md` does the same for the massage gun guide (the basics, the 20 zones with their positions, paths, times and keep-off lines, the sore places and activities) and the 33 common conditions. Regenerate it after editing those tables in `js/catalog.js`: `node tools/07-review-massage.mjs`.

`docs/review-videos.md` lists all 311 YouTube videos the app links to (196 for the 53 exercises, 115 for the 32 stretches) as links with a tick box each: they were chosen by their titles and nobody has watched them yet. Regenerate it after editing the videos in `data/guides.json` or `data/stretches.json`: `node tools/08-review-videos.mjs`. The smoke test checks that all three sheets are current.

## Known limits

- **Nerves are schematic and there are no limb vessels**: the nerves are tubes drawn along Z-Anatomy centre lines, so their thickness is not to scale, and because they are fitted bone by bone a nerve can graze a muscle or bone. Cranial nerves and the autonomic system are not included.
- **Ligaments come from a different source model**: they are fitted onto this skeleton bone by bone (each bone fit is within about 3 mm RMS), so an end can sit slightly off its bone. Joint capsules, most small ligaments of the hand and foot, the palmar aponeurosis and the thoracolumbar fascia are left out (the last two did not sit cleanly on this model).
- **Synergists and antagonists come from the movement table**: they cover the 29 movements in the app, so muscles outside those movements (for example in the face or hand) have none listed.
- **Joint movements are illustrative**: they use a bend deformer, not a real skeleton rig, so muscle shapes near a joint are approximate and the shoulder blade does not move.
- **Origin / insertion maps are estimated automatically**: they come from the distance between muscle and bone surfaces, so positions are approximate, and attachments to fascia or other muscles are not shown.
- **Landmark dots are estimated**: each dot is placed where the attached muscles and ligaments touch the bone, with a hint for which end and side; nobody has checked each one against a real body. On midline bones (sternum, jaw, skull, sacrum) a landmark that has a left and a right (the angle of the jaw, a transverse process) is shown on the right half; the six that are on the body's midline (jugular notch, tip of the xiphoid, median sacral crest, point of the chin, external occipital protuberance, glabella) sit on the middle of the bone.
- **Tendons are not coloured separately**: the model builds each muscle and its tendon as one piece.
- **The English descriptions are translated from the Chinese**: both languages carry the same content, so an error in one is an error in both.
- **Videos are third-party YouTube content**: they were picked from search results and may be removed by their owners; the search button always works.
- **The massage gun text is general self-care advice**: written by AI from common guidance for percussion massagers (times, pressure, places to keep off) and not yet read by a therapist; it is not treatment and does not replace a professional assessment.
- **The text is for study only**: it is compiled from standard anatomy textbooks, details such as nerve root levels differ between textbooks, and it does not replace professional medical judgement.

## Sources and licences

- **3D model**: BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution-Share Alike 2.1 Japan.
  The files in `models/` are simplified, compressed derivatives and carry the same licence (see `models/LICENSE.md`).
  The STL version comes from [Kevin-Mattheus-Moerman/BodyParts3D](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D).
  Citation: Mitsuhashi N, et al. BodyParts3D: 3D structure database for anatomical concepts. *Nucleic Acids Res.* 2009;37:D782–5.
- **Ligaments, joint cartilage and nerves** (`models/extra.glb`): Z-Anatomy, "The libre 3D atlas of anatomy" (<https://www.z-anatomy.com>),
  licensed under CC BY-SA 4.0. The exports were taken from [mhaney93/body-atlas](https://github.com/mhaney93/body-atlas); the BodyParts3D 4.0
  bones used to fit them (BodyParts3D, © The Database Center for Life Science, CC Attribution 4.0 International) from
  [ashemag/human-atlas](https://github.com/ashemag/human-atlas). Changes: selected, merged, fitted onto this skeleton, nerves turned into tubes.
  `models/extra.glb` carries the same CC BY-SA 4.0 licence (see `models/LICENSE.md`).
- **three.js**: MIT licence (`vendor/THREE-LICENSE`).
