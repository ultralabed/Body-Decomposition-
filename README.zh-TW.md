# Body Decomposition｜3D 肌肉骨骼分層圖

[English](README.md) | **繁體中文**

**線上版：<https://ultralabed.github.io/Body-Decomposition-/>**

可以用手指旋轉、一層一層剝開、點選每一塊肌肉和骨頭的 3D 人體圖，給物理治療的學習和衛教使用。
打開網頁就能用，不用安裝，手機和電腦都可以。介面和說明有**繁體中文**和**英文**，按右上角的 `EN` / `中` 隨時切換。

- **1,136 個可以點的構造**：424 個肌肉零件、231 塊骨頭與牙齒、100 條韌帶與支持帶、85 條周邊神經，還有軟骨、半月板、椎間盤、內臟、心臟血管、大腦。
- **真人形狀的模型**：來自 [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/)（日本生命科學資料庫中心）。
  韌帶、半月板、關節唇和周邊神經來自 [Z-Anatomy](https://www.z-anatomy.com)，對位到同一副骨架上。
- **658 種構造都有中文和英文說明**：一句白話、起點、止點、動作、神經支配、血液供應、臨床重點。

## 馬上打開

**GitHub Pages**

網址是 <https://ultralabed.github.io/Body-Decomposition-/>。

程式放在 `main` 分支。網站從 `main` 分支的根目錄發布：
**Settings → Pages → Source** 選 *Deploy from a branch*，Branch 選 `main`、資料夾選 `/ (root)`。
每次把新內容推到 `main`，GitHub 會自動重新發布，大約一兩分鐘後生效。

**在自己電腦上**

```bash
git clone https://github.com/ultralabed/Body-Decomposition-.git
cd Body-Decomposition-
python3 -m http.server 8000
# 瀏覽器打開 http://localhost:8000
```

不需要 `npm install`，也沒有建置步驟。（直接雙擊 `index.html` 不行，瀏覽器會擋住模型檔，一定要經過上面這種小伺服器。）

## 功能

| 功能 | 做什麼 |
| --- | --- |
| 旋轉／縮放 | 一根手指轉、兩根手指放大和搬動；前後左右按鈕；點兩下飛過去 |
| 剝層 | 皮膚 → 淺層肌 → 中層肌 → 深層肌 → 骨骼，一鍵切換 |
| 圖層 | 9 個圖層各自開關、各自調透明度；可以只看左邊或右邊 |
| 選取工具 | 隱藏、變透明、只看這個、其他變淡、多選、復原、全部顯示 |
| 說明卡 | 中英文名稱、白話說明、起點、止點、動作、神經支配、血液供應、怎麼摸到它（123 塊肌肉）、臨床重點、朗讀英文、個人筆記 |
| 並排比較 | 選兩個構造（或按「跟另一個比較」），起點、止點、動作、神經支配、血液供應會並排列出 |
| 骨頭標記（觸診） | 肌肉的說明卡會列出它接在哪些摸得到的骨頭標記上（點一下就到那塊骨頭看位置）。點骨頭，說明卡會列出隔著皮膚摸得到的骨頭標記（52 塊骨頭、共 145 個：髂前上棘、大轉子、肩峰、肱骨內上髁、內外踝、第七頸椎和其他棘突、第十二肋…），每個都寫怎麼摸到，還有按鈕直接跳到接在那裡的肌肉；按「在模型上標出位置」會在骨頭上點一個黃點，按「全部標出來」會把這塊骨頭的標記都用編號點出來，還能從這塊骨頭開始那一區的觸診導覽（位置是依肌肉接觸骨頭的地方估算的） |
| 起點／止點上色 | 在骨頭上把肌肉附著的地方塗色：紅色起點、藍色止點 |
| 最近新增 | 工具面板最上面列出最新加的功能，點一下就帶你過去 |
| 搜尋 | 中文或英文都可以，例如「二頭」或 `biceps`；也找得到骨頭標記（「髂前上棘」、`ASIS`、`Lister`），點下去會打開那塊骨頭的說明卡並在模型上標出位置；搜尋框空著時會給九個「試試看」的範例字（每一種各一個），並列出最近看過的 8 個構造、訓練動作或伸展；也找得到肌群和口語的名字（「旋轉肌」、「股四頭」、「腹肌」、「膝蓋」、`quads`、`calf`），點「群組」那一列會把整組肌肉亮起來；身體部位的口語字也可以（「手腕」、「脖子」、「腳踝」、`lower back`），點「部位」那一列鏡頭會轉過去；訓練動作、伸展、關節動作和神經根也搜得到（「深蹲」、「拉筋」、「肩外展」、`C5`、`pushup`），點下去就打開那個動作、伸展或神經根的說明；打功能的名字（「測驗」、「觸診」、「皮節」、「X光」、`quiz`）會打開放那個功能的面板；照平常講話的方式打也找得到（「膝蓋痛」、「核心訓練」、「前臂肌肉」、`biceps muscle`、`squats`：找不到時會自動去掉「痛」「訓練」「肌肉」這類多的字或複數的 s 再找一次）；29 種常見問題也可以直接打名字（「網球肘」、「五十肩」、「媽媽手」、「落枕」、「腕隧道」、`tennis elbow`、`frozen shoulder`）：點下去會把常見相關的構造亮起來，說明面板最上面用一句白話講它在哪裡（只講位置，不是診斷）；搜尋模型裡沒有的東西（四肢的血管、髕韌帶、滑囊）時會直接告訴你沒有 |
| 部位 | 12 個快速跳轉（肩膀、手肘、腰背、髖、膝、足踝…），可以只顯示那個部位；8 個「肌肉觸診導覽」（肩膀、手臂、手、髖與大腿、小腿與足、頭頸、臉、軀幹，共 72 步），一塊一塊亮起來，告訴你請對方做什麼動作來摸到它（從肌肉的說明卡也能直接從那塊開始）；還有「觸診導覽」：一個部位（膝蓋、肩膀、脊椎、骨盆底的骨架、下巴關節…）的骨頭標記一個一個帶你摸，骨頭上標出位置並告訴你怎麼找 |
| 肌群 | 32 組功能性肌群（旋轉肌袖、核心、股四頭肌、膕旁肌…），加上 8 組韌帶（膝、踝、髖、肩、肘與腕、脊椎、骨盆、支持帶）；同一個面板還可以依神經、依神經根看肌肉，也有一份 29 種「常見問題」的清單（網球肘、五十肩、腕隧道、腳踝扭傷…，照身體部位分組）：點一個，常見相關的構造會亮起來，並用一句白話講它在哪裡（只講位置，不是診斷） |
| 神經與神經根 | 33 條周邊神經和 C1–S5 神經根：點一下，它支配的肌肉全部亮起來（肌節）；選神經根時還會出現一張小卡，寫這一節的皮膚感覺點、代表動作和反射（例如 C5：手肘外側、彎手肘、肱二頭肌反射），模型上也會用黃點標出感覺點的大概位置；選神經時，神經本身走的路線會用黃色畫出來，穿過肌肉也看得到 |
| 協同肌與拮抗肌 | 每條肌肉的說明卡會列出協同肌、拮抗肌，還有它負責的動作，按一下就播放 |
| 關節動作 | 29 個動作動畫（肩、肘、腕、髖、膝、踝、軀幹、頸、深蹲），把主動肌（金色）、協同肌（青色）、拮抗肌（紫色）亮起來，附正常活動角度 |
| 訓練動作 | 53 個訓練動作，分五類（我的訓練、下肢、上肢與肩胛、核心與頸部、臉下顎與吞嚥，包含顏面神經麻痺復健、顳顎關節和 Shaker 吞嚥訓練）：主要出力的肌肉亮金色、幫忙的亮青色、負責穩定的亮藍色。219 條肌肉每一條都至少出現在一個動作裡 |
| 居家運動單 | 把訓練動作和伸展加進一張單子，可以列印（步驟、常見錯誤、留空格寫次數組數、網站連結）或複製成文字傳給病人（每個動作下面附一個直接打開它的連結）。每個訓練動作、伸展和關節動作也有「分享這個動作的連結」，對方打開就直接看到那個動作 |
| 教學與影片 | 每個訓練動作都有步驟教學、常見錯誤、簡單版和進階版，還有中文和英文的 YouTube 教學影片，可以直接在頁面裡播放；另外有一個按鈕可以到 YouTube 搜尋更多 |
| 肌肉的動作與訓練 | 點一塊肌肉再按「動作訓練」：它參與哪些關節動作、想練它做什麼最直接、哪些動作也會練到它，還有協同肌和拮抗肌，還有怎麼伸展它（32 個伸展動作，附步驟、注意事項和影片） |
| 測驗 | 十一種練習方式：神經根（看代表動作和亮起來的肌肉，選出它檢查的是哪一節）、摸摸看是誰（藏起名字的「怎麼摸到它」，猜是哪塊肌肉）、看圖選名字、在模型上找、考神經支配、考負責動作、看黃點選骨頭標記、看名字在骨頭上點出標記（鏡頭會先轉到標記那一面）、哪一條肌肉附著在這個骨頭標記、混合，還有翻面字卡（翻面看起點、止點、動作、神經，再按「記得了」或「還不熟」）；可選範圍，會記最高分，還有「答錯過的」題庫幫你複習 |
| 切面 | 左右、上下、前後三個方向把身體切開 |
| 分解圖 | 把所有零件往外散開 |
| X 光模式 | 全部半透明 |
| 語言 | 繁體中文／英文隨時切換；網址加 `?lang=en` 或 `?lang=zh` 可以指定 |
| 其他 | 滑鼠移過去顯示名字、名稱標籤、截圖、分享連結、儲存畫面（兩者都會記住當時的畫面：隱藏和變淡的構造、只看一側、「只顯示這個部位」、圖層透明度、X 光、切面和分解圖）；在訓練動作或關節動作進行中按分享，連結會直接打開那個動作；App 已經開著時再打開另一個連結，也會直接套用、淺色／深色、自動旋轉、「加到主畫面」按鈕（iPhone 會顯示怎麼手動加），加入後可離線使用；讀螢幕軟體會唸出選到的構造名稱和一句白話說明 |

鍵盤（電腦）：`/` 搜尋（`↓` `↑` 在結果裡上下移動，`Enter` 打開）、`H` 隱藏、`T` 變透明、`I` 只看這個、`F` 靠近看、`Ctrl+Z` 復原、`Esc` 取消選取。

## 資料夾

```
index.html            網頁本體
css/app.css           樣式
js/main.js            啟動
js/core.js            3D 引擎：載入模型、顏色、點選、鏡頭、切面、分解
js/ui.js              所有面板和按鈕
js/catalog.js         圖層、部位、肌群、關節動作的清單
js/motion.js          關節動作（彎曲變形）
js/attach.js          起點／止點上色
js/quiz.js            測驗
js/i18n.js            語言切換和英文對照表
data/anatomy.json     每個構造的基本資料（由 data/src 產生）
data/text-zh.json     中文說明（由 data/src 產生）
data/text-en.json     英文說明（由 data/src/en 產生）
data/guides.json      訓練動作的教學文字和 YouTube 連結（由 data/src/guides 產生）
data/stretches.json   伸展動作的教學文字和 YouTube 連結（由 data/src/stretches 產生）
data/landmarks.json   可觸診的骨頭標記（由 data/src/landmarks.json 產生）
data/src/*.json       中文說明原始檔，要改說明就改這裡
data/src/en/*.json    英文說明原始檔
models/*.glb          壓縮後的 3D 模型（骨骼、肌肉、其他；extra = 韌帶、關節軟骨、神經）
vendor/               three.js
tools/                把 BodyParts3D 和 Z-Anatomy 原始檔轉成 models/*.glb 的程式
sw.js                 離線快取
```

## 測試

```bash
node tools/test/smoke.mjs          # 用無頭瀏覽器自動檢查主要功能（需要 Playwright）
node tools/test/perf.mjs           # 量幾種畫面的繪製次數、三角形數和每格時間
node tools/test/a11y.mjs           # 無障礙檢查：沒有名稱的按鈕、文字對比（深淺兩種主題）、鍵盤能不能走到
node tools/test/monkey.mjs         # 亂按測試：隨機按畫面上的按鈕（用種子可以重現），回報程式錯誤
node tools/test/modes.mjs          # 進入每一種模式，用 30 種方式打斷（其中 10 種是搜尋結果列），再按剩下的按鈕，回報程式錯誤
```

工作筆記、待辦清單和協作規則在 [ROADMAP.md](ROADMAP.md)。

## 修改文字說明

改 `data/src/`（中文）或 `data/src/en/`（英文）裡的 `muscles-*.json`、`other-*.json`，然後：

```bash
cd tools && npm install && node 02-build-data.mjs
```

## 重新產生模型（一般用不到）

```bash
git clone --depth 1 https://github.com/Kevin-Mattheus-Moerman/BodyParts3D bp3d
cd tools && npm install
node 01-simplify.mjs ../bp3d/assets/BodyParts3D_data/stl ./cache 9   # 9 = 每個三角形約 9 平方公釐，數字越小越精細
node 02-build-data.mjs
node 03-pack.mjs ./cache
```

原始模型約 2,630 萬個三角形（1.3 GB），簡化後約 122 萬個三角形，這三個 GLB 檔合計約 5 MB。

`models/extra.glb`（韌帶、半月板、關節唇和神經；約 12.8 萬個三角形，1.7 MB）是另外從 Z-Anatomy 的匯出檔做的。
BodyParts3D 3.0、BodyParts3D 4.0 和 Z-Anatomy 的四肢姿勢有一點不一樣，所以做法是把來源的每一塊骨頭對到這裡的同一塊骨頭，
每個韌帶或神經的點再跟著它旁邊的骨頭移動。需要 Python 加上 numpy、scipy：

```bash
git clone --depth 1 https://github.com/mhaney93/body-atlas     # Z-Anatomy 匯出檔：data-sources/z-anatomy
git clone --depth 1 https://github.com/ashemag/human-atlas     # BodyParts3D 4.0 的骨頭：public/models
cd tools
node 04-dump-bones.mjs bones.json
python3 05-z-anatomy.py bones.json ../body-atlas/data-sources/z-anatomy ../human-atlas/public/models
node 02-build-data.mjs
```

## 審閱

`docs/review-palpation.md` 列出 app 裡所有觸診文字（每塊肌肉怎麼摸、每個骨頭標記怎麼找），每條都有勾選框，方便請治療師逐條看過。用 `node tools/06-review-sheet.mjs` 重新產生。

## 已知限制

- **神經是示意的，而且沒有四肢血管**：神經是沿著 Z-Anatomy 的中心線畫出來的管子，粗細不是真實比例；因為是一塊骨頭一塊骨頭對位的，神經有些地方可能擦過肌肉或骨頭。腦神經和自律神經沒有收錄。
- **韌帶來自另一個模型**：一塊骨頭一塊骨頭對位到這副骨架上（每塊骨頭的對位誤差約 3 公釐以內），所以韌帶的端點可能稍微離開骨頭。關節囊、手腳大部分的小韌帶、掌腱膜和胸腰筋膜沒有收錄（後兩個放上來位置不乾淨）。
- **協同肌和拮抗肌是從動作表整理的**：只涵蓋 app 裡的 29 個動作，沒出現在這些動作裡的肌肉（例如臉部、手部小肌肉）不會列出。
- **關節動作是示意動畫**：用「彎曲變形」做的，不是真的骨架綁定，肌肉在關節附近的形狀只是近似；肩胛骨不會跟著動。
- **起點／止點上色是自動估算**：依肌肉和骨頭表面的距離算出來，是大概位置；附著在筋膜或其他肌肉上的部分不會顯示。
- **骨頭標記的黃點是估算的**：依附著在那裡的肌肉和韌帶碰到骨頭的位置，再加上「哪一端、哪一側」的提示算出來；還沒有人一個一個用眼睛核對，胸骨、下頜骨、頭骨這類在正中間的骨頭，點會放在右半邊。
- **肌腱沒有另外分色**：模型把肌肉和肌腱做成同一塊。
- **英文說明是從中文翻譯來的**：兩種語言內容相同，中文有錯的地方英文也會錯。
- **影片是別人的 YouTube 內容**：從搜尋結果挑選，可能被作者下架；「到 YouTube 搜尋」的按鈕永遠可以用。
- **文字內容僅供學習**：依一般解剖學教科書整理，神經根節等細節各教科書略有出入，不能取代專業醫療判斷。

## 來源與授權

- **3D 模型**：BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution-Share Alike 2.1 Japan。
  `models/` 裡的檔案是簡化、壓縮後的衍生作品，沿用相同授權（見 `models/LICENSE.md`）。
  STL 版本取自 [Kevin-Mattheus-Moerman/BodyParts3D](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D)。
  引用文獻：Mitsuhashi N, et al. BodyParts3D: 3D structure database for anatomical concepts. *Nucleic Acids Res.* 2009;37:D782–5.
- **韌帶、關節軟骨與神經**（`models/extra.glb`）：Z-Anatomy, "The libre 3D atlas of anatomy"（<https://www.z-anatomy.com>），
  授權為 CC BY-SA 4.0。匯出檔取自 [mhaney93/body-atlas](https://github.com/mhaney93/body-atlas)；對位用的 BodyParts3D 4.0 骨頭
  （BodyParts3D, © The Database Center for Life Science, CC Attribution 4.0 International）取自
  [ashemag/human-atlas](https://github.com/ashemag/human-atlas)。修改內容：挑選、合併、對位到這副骨架、把神經做成管狀。
  `models/extra.glb` 沿用 CC BY-SA 4.0（見 `models/LICENSE.md`）。
- **three.js**：MIT 授權（`vendor/THREE-LICENSE`）。
