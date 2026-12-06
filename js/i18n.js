// Language support: 繁體中文 (zh) and English (en).
//
// - UI sentences are written in Chinese in the code as t('中文') and looked
//   up in the EN table below when the language is English. A key may end in
//   "@something" to tell two uses of the same Chinese word apart; that
//   suffix is never shown.
// - Lists in catalog.js store pairs [中文, English]; L(pair) picks one.
// - Structure names: Chinese comes from data/anatomy.json, English is the
//   BodyParts3D name itself.

let lang = 'zh';
let info = {};

export const getLang = () => lang;
export function setLang(l) { lang = l === 'en' ? 'en' : 'zh'; }
export function setInfo(i) { info = i; }

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const zhName = (key) => info[key]?.zh || key;
const zhPart = (p) => (p.side === 'R' ? '右' : p.side === 'L' ? '左' : '') + zhName(p.key);

// Name in the current language, and "alt" = the same name in the other one.
export const keyName = (key) => (lang === 'en' ? cap(key) : zhName(key));
export const keyAlt = (key) => (lang === 'en' ? zhName(key) : key);
export const partName = (p) => (lang === 'en' ? cap(p.en) : zhPart(p));
export const partAlt = (p) => (lang === 'en' ? zhPart(p) : p.en);

export const L = (pair) => (Array.isArray(pair) ? pair[lang === 'en' ? 1 : 0] : pair);

export function t(key, vars) {
  let s = lang === 'en' ? EN[key] : undefined;
  if (s === undefined) {
    if (lang === 'en') (globalThis.__i18nMissing ||= new Set()).add(key);
    s = key.replace(/@\w+$/, '');
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

// Fixed text in index.html: data-t="中文" sets the text, and
// data-t-attr="placeholder=中文|title=中文" sets attributes.
export function applyStatic(root = document) {
  for (const el of root.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of root.querySelectorAll('[data-t-attr]')) {
    for (const pair of el.dataset.tAttr.split('|')) {
      const i = pair.indexOf('=');
      el.setAttribute(pair.slice(0, i), t(pair.slice(i + 1)));
    }
  }
}

const EN = {
  // tabs and panel titles
  '圖層': 'Layers', '部位': 'Regions', '肌群': 'Groups', '動作@tab': 'Motion', '測驗': 'Quiz', '工具': 'Tools',
  '關節動作': 'Joint movements', '說明': 'Info',
  // page chrome
  '3D 肌肉骨骼分層圖': '3D layered musculoskeletal atlas',
  '正在載入模型…': 'Loading the model…',
  '正在載入模型… {n}%': 'Loading the model… {n}%',
  '快好了，正在組裝身體…': 'Almost there, putting the body together…',
  '模型載入失敗，請檢查網路後重新整理頁面。': 'The model could not be loaded. Check your connection and reload the page.',
  '這個裝置或瀏覽器無法開啟 3D（WebGL）。請換一個瀏覽器試試。': 'This device or browser cannot show 3D (WebGL). Please try another browser.',
  '模型：BodyParts3D © 日本生命科學資料庫中心（DBCLS），CC BY-SA 2.1 JP': 'Model: BodyParts3D © The Database Center for Life Science (DBCLS), CC BY-SA 2.1 JP',
  '3D 人體模型': '3D model of the human body',
  '搜尋肌肉、骨頭…（中文或英文）': 'Search muscles, bones…',
  '搜尋構造': 'Search structures', '清除搜尋': 'Clear search',
  '視角': 'View', '前': 'F', '後': 'B', '左': 'L', '右': 'R',
  '前面': 'Front view', '後面': 'Back view', '左側面': 'Left side view', '右側面': 'Right side view',
  '重設視角': 'Reset view', '復原上一步': 'Undo', '全部顯示': 'Show everything',
  '關閉面板': 'Close panel', '主選單': 'Main menu', '剝層': 'Peel',
  // selection
  '{name}（左右兩側）': '{name} (both sides)',
  '{name}（{n} 個部分）': '{name} ({n} parts)',
  '已選 {n} 個構造': '{n} structures selected',
  '、': ', ', '：': ': ',
  '全部都回來了': 'Everything is back', 'X 光': 'X-ray', '切面': 'Section', '分解圖': 'Exploded', '關掉：{list}': 'Off: {list}', '畫面恢復正常了': 'Back to the normal view',
  '找不到，換個字試試（例如「二頭」或 biceps）': 'Nothing found. Try another word, for example "biceps".',
  '其他構造已變淡。按左邊的「全部顯示」可以恢復': 'Everything else is faded. Tap "Show everything" on the left to bring it back.',
  '隱藏': 'Hide', '變透明': 'Fade', '只看這個': 'Isolate', '其他變淡': 'Fade rest', '靠近看': 'Zoom in', '多選': 'Multi',
  '多選開啟：一個一個點，可以選很多個': 'Multi-select on: tap one after another to pick several',
  '多選關閉': 'Multi-select off',
  '已隱藏。按左邊的復原箭頭可以叫回來': 'Hidden. Tap the undo arrow on the left to bring it back.',
  // layers
  '{name}透明度': '{name} opacity', '{n} 種': '{n}',
  '打開或關掉每一層，拉桿可以讓它變透明。右邊的「剝層」是一鍵版本。': 'Switch each layer on or off; the slider makes it see-through. "Peel" on the right is the one-tap version.',
  '只看身體的一邊': 'Show one side of the body',
  '兩邊': 'Both', '只看右邊': 'Right only', '只看左邊': 'Left only',
  '全部構造清單（點名字會帶你去看）': 'All structures (tap a name to go there)',
  '顯示或隱藏': 'Show or hide',
  // regions
  '點一下就飛過去看那個部位（手腳以右邊為主）。': 'Tap to fly to that part of the body (limbs: the right side).',
  '只顯示這個部位': 'Show only this region',
  '把其他部位的肌肉骨頭先收起來，畫面比較乾淨': 'Put away the muscles and bones of other regions for a cleaner view',
  // groups and motions
  '常一起工作的肌肉。點一下，這群肌肉會亮起來，其他的會變淡。': 'Muscles that work together. Tap a group to light it up and fade the rest.',
  '{name}：亮起來的就是（共 {n} 條）': '{name}: the highlighted ones ({n} muscles)',
  '選一個動作：模型會動給你看，而且把「負責出力的肌肉」亮起來。': 'Pick a movement: the model performs it and the muscles doing the work light up.',
  '簡單說：': 'In short:', '正常角度': 'Normal range',
  '暫停': 'Pause', '播放': 'Play', '動作進度': 'Movement progress',
  '右邊': 'Right', '左邊': 'Left',
  '主要出力的肌肉（金色）': 'Prime movers (gold)', '幫忙的肌肉（青色）': 'Helpers (teal)',
  '其他肌肉變淡': 'Fade other muscles', '只留下有出力的肌肉，比較好看清楚': 'Keep only the working muscles so they are easy to see',
  '結束這個動作': 'End this movement', '結束動作': 'End movement', '肩胛骨': 'the shoulder blade', '手指': 'the fingers', '腳趾': 'the toes', '前臂旋轉': 'forearm rotation', '腳掌內外翻': 'turning the sole in and out', '這個動作主要是{part}在動，模型還不能動{part}，所以用肌肉一亮一暗表示正在出力。': 'In this exercise the movement is mostly {part}, which the model cannot move yet, so the working muscles glow on and off to show the effort.', '這是「撐住不動」的動作：關節不動，亮起來的肌肉一直在出力。': 'This is a hold: the joints stay still while the glowing muscles keep working.', '結束測驗': 'End quiz',
  '動作是用「彎曲變形」模擬的示意動畫，肌肉在關節附近的形狀只是近似，不是精確的生物力學模擬。': 'The movement is an illustrative animation made with a bend deformer. Muscle shapes near the joint are approximate; this is not a precise biomechanical simulation.',
  // info card
  '還沒選東西。在模型上點一塊肌肉或骨頭，這裡就會出現它的說明。': 'Nothing selected yet. Tap a muscle or bone on the model and its description appears here.',
  '你選了 {n} 個構造。點名字看單一個的說明。': 'You selected {n} structures. Tap a name to read about just that one.',
  '關閉起點／止點': 'Hide origin / insertion', '在骨頭上顯示起點／止點': 'Show origin / insertion on the bones',
  '左右兩側': 'Both sides', '右側': 'Right', '左側': 'Left',
  '起點': 'Origin', '止點': 'Insertion', '動作': 'Action', '神經支配': 'Innervation', '血液供應': 'Blood supply',
  '關閉起止點': 'Hide attachments', '看起點／止點': 'Origin / insertion', '在骨頭上看起點／止點': 'Show origin / insertion on the bone',
  '只選右邊': 'Right side only', '左右一起選': 'Select both sides',
  '選整塊肌肉（{n} 部分）': 'Whole muscle ({n} parts)',
  '唸出英文名稱': 'Say the English name', '臨床重點': 'Clinical note',
  '我的筆記（只存在這台裝置）': 'My notes (saved on this device only)',
  '例如：觸診位置、牽拉方式、上課重點…': 'For example: where to palpate, how to stretch, class notes…',
  '模型編號': 'Model ID',
  '紅色＝起點': 'Red = origin', '藍色＝止點': 'Blue = insertion', '紫色＝兩端都在這塊骨頭': 'Purple = both ends on this bone',
  '顏色是用「肌肉離骨頭表面夠近的地方」自動算出來的，是大概位置；附在筋膜或其他肌肉上的部分不會顯示。': 'The colours are worked out automatically from where the muscle lies close to the bone surface, so they are approximate. Attachments to fascia or to other muscles are not shown.',
  '在 {n} 塊骨頭上標出了附著位置': 'Attachments marked on {n} bones',
  '這條肌肉沒有貼在骨頭上的部分（或模型上離骨頭太遠），所以沒有顏色': 'This muscle does not touch a bone in the model, so nothing is coloured',
  '這個瀏覽器不支援朗讀': 'This browser cannot read text aloud',
  // tools
  '顯示': 'Display',
  'X 光模式': 'X-ray mode', '全部變成半透明，一次看穿裡面': 'Make everything see-through',
  '名稱標籤': 'Name labels', '選到的構造旁邊顯示名字': 'Show a name next to selected structures',
  '自動旋轉': 'Auto-rotate', '模型自己慢慢轉': 'The model turns slowly by itself',
  '淺色背景': 'Light background', '白天或投影時比較清楚': 'Easier to see in daylight or on a projector',
  '切開來看（切面）': 'Cut it open (section plane)',
  '打開切面': 'Section plane', '像切蛋糕一樣把身體切開，看裡面一層一層': 'Slice the body like a cake to see the layers inside',
  '左右切': 'Left–right', '上下切': 'Top–bottom', '前後切': 'Front–back',
  '切面位置': 'Plane position', '換看另一邊': 'Show the other half',
  '分解圖（把零件散開）': 'Exploded view (spread the parts)', '分解程度': 'How far apart',
  '儲存與分享': 'Save & share', '截圖': 'Snapshot', '分享': 'Share', '存畫面': 'Save view',
  '我存的畫面': 'Saved views', '刪除': 'Delete', '我寫過筆記的構造': 'Structures with my notes',
  '其他': 'More', '操作教學': 'How to use', '關於與授權': 'About & licence',
  '目前畫面的截圖': 'Snapshot of the current view',
  '手機：長按圖片就能儲存或分享。電腦：按下面的按鈕下載。': 'Phone: press and hold the picture to save or share it. Computer: use the button below.',
  '下載圖片': 'Download image', '關閉': 'Close',
  '連結已複製，貼給別人就能看到同一個畫面': 'Link copied. Anyone who opens it sees the same view.',
  '連結已放到網址列，可以直接複製': 'The link is now in the address bar, ready to copy.',
  '畫面存好了，在下面的清單裡': 'View saved. It is in the list below.',
  // help and about
  '怎麼玩': 'How to use',
  '一根手指': 'One finger', '在模型上滑：轉動模型': 'Drag on the model to rotate it',
  '兩根手指': 'Two fingers', '張開或捏合：放大縮小；一起移動：搬動模型': 'Pinch to zoom; drag together to move the model',
  '點一下': 'Tap', '選一塊肌肉或骨頭，它會變亮藍色': 'Select a muscle or bone; it turns bright blue',
  '點兩下': 'Double-tap', '飛過去靠近看': 'Fly in for a closer look',
  '右邊剝層': 'Peel (right)', '像剝洋蔥，一層一層往裡面看': 'Like an onion: look deeper one layer at a time',
  '滑鼠': 'Mouse', '左鍵轉、右鍵搬、滾輪放大縮小': 'Left button rotates, right button moves, wheel zooms',
  '選到東西後，下面會出現工具：隱藏、變透明、只看這個、其他變淡。左邊的箭頭可以復原上一步。': 'After you select something, tools appear at the bottom: Hide, Fade, Isolate, Fade rest. The arrow on the left undoes the last step.',
  '開始': 'Start', '關於': 'About',
  'Body Decomposition 是給物理治療學習用的 3D 肌肉骨骼分層圖，共 {n} 個可以點選的構造。': 'Body Decomposition is a 3D layered musculoskeletal atlas for physical therapy study, with {n} selectable structures.',
  '3D 模型': '3D model', '文字說明': 'Text', '程式': 'Code',
  'BodyParts3D, © The Database Center for Life Science（日本生命科學資料庫中心），以 CC 姓名標示-相同方式分享 2.1 日本 授權。本專案將原始模型簡化、壓縮後使用，衍生的模型檔沿用相同授權。': 'BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution-Share Alike 2.1 Japan. This project uses a simplified, compressed version of the original model; the derived model files carry the same licence.',
  '依一般解剖學教科書內容整理，僅供學習參考，不能取代專業醫療判斷。神經根節與附著點細節各教科書略有出入。': 'Compiled from standard anatomy textbooks for study only; it does not replace professional medical judgement. Nerve root levels and attachment details differ slightly between textbooks.',
  '使用 three.js（MIT 授權）。': 'Built with three.js (MIT licence).',
  // nerves, partners, per-muscle movements
  '功能肌群': 'Function', '依神經': 'By nerve', '依神經根': 'By root',
  '選一條神經，它管的肌肉會全部亮起來。這條神經受傷時，這些肌肉可能會沒力。': 'Pick a nerve to light up every muscle it supplies. If that nerve is injured, these are the muscles that may become weak.',
  '{n} 條肌肉': '{n} muscles',
  '黃色的線是這條神經走的路線（有 3D 形狀的才會出現），粗細只是示意，不是真實比例。': 'The yellow line is the path of the nerve itself (shown for the nerves that have a 3D shape). Its thickness is schematic, not to scale.',
  '這條神經管的肌肉（點一下全部亮起來）': 'Muscles this nerve supplies (tap to light them all up)',
  '{name}：亮起來的就是（共 {n} 種）': '{name}: the highlighted ones ({n} structures)',
  '選一節神經根（例如 C5），由它支配的肌肉會亮起來，也就是這一節的「肌節」。數字是肌肉數量。': 'Pick a spinal root (for example C5) to light up the muscles it supplies: its myotome. The number is how many muscles.',
  '頸神經（C）': 'Cervical (C)', '胸神經（T）': 'Thoracic (T)', '腰神經（L）': 'Lumbar (L)', '薦神經（S）': 'Sacral (S)',
  '神經根節是照說明文字裡寫的節數整理的，各教科書略有出入。': 'Root levels follow the levels given in the descriptions; textbooks differ slightly.',
  '對手肌肉：做相反的動作，這時會被拉長（紫色）': 'Antagonists: they do the opposite movement and are lengthened here (violet)',
  '同一條神經管的肌肉（點一下全部亮起來）': 'Muscles with the same nerve supply (tap to light them all up)',
  '它負責的動作（點一下看示範）': 'Movements it produces (tap to watch)',
  '一起出力的夥伴（協同肌）': 'Muscles that help it (synergists)',
  '做相反動作的對手（拮抗肌）': 'Muscles that oppose it (antagonists)',
  '答錯過的題目還不到 4 個，先去考別的範圍吧': 'Fewer than 4 missed structures so far. Try another range first.',
  // training exercises
  '訓練動作': 'Exercises',
  '骨頭標記': 'Bony landmark',
  '群組': 'Group',
  '試試看': 'Try',
  '面板': 'Panel', '打開這個面板': 'Open this panel',
  '關節動作@row': 'Movement', '訓練動作@row': 'Exercise', '伸展@row': 'Stretch', '神經根': 'Nerve root', '這個神經根支配的肌肉': 'The muscles this root supplies',
  '部位@row': 'Region', '鏡頭已轉到：{name}': 'Camera turned to: {name}',
  '這個模型只有軀幹的大血管，沒有四肢的血管。': 'This model has only the large vessels of the trunk, not the arteries and veins of the limbs.',
  '這個模型沒有髕韌帶（髕腱）。': 'This model has no patellar ligament (patellar tendon).',
  '這個模型沒有這個構造。': 'This model does not have this structure.',
  '收起': 'Show less',
  '全部顯示（{n} 項）': 'Show all ({n})',
  '神經根小卡': 'Root cards',
  '點一節神經根，看它的皮膚感覺點、代表動作和反射': 'Pick a spinal root to see its skin point, key movement and reflex',
  '測驗：神經根': 'Quiz: roots',
  '看代表動作，選出它檢查的是哪一節': 'See a key movement and pick the root it tests',
  '這個動作主要檢查哪一節神經根？': 'Which spinal root does this movement mainly test?',
  '考檢查神經根常用的 10 個代表動作（上肢 5 個、下肢 5 個；「考什麼」只看「答錯過的」）。': 'Asks the 10 key movements used to test the spinal roots (5 in the arm, 5 in the leg; of "What", only "My misses" changes it).',
  '皮膚感覺點': 'Skin point',
  '{root} 感覺點': '{root} skin point',
  '模型上的黃點是感覺點的大概位置。': 'The yellow dot on the model is roughly where the skin point is.',
  '代表動作': 'Key movement',
  '反射': 'Reflex',
  '皮膚感覺點和代表動作依脊髓損傷國際分類標準（ISNCSCI）整理，是檢查這一節最常用的位置。': 'Skin points and key movements follow the international standard for classifying spinal cord injury (ISNCSCI): the places most often used to test this level.',
  '這一節沒有常用的單一檢查點；亮起來的是說明文字裡寫到這一節的肌肉。': 'This level has no single standard test point; the lit muscles are those whose descriptions name this level.',
  '觸診方法依一般觸診教科書整理，尚未經治療師逐條審閱，僅供學習；按壓請輕柔，有疼痛就停。': 'Palpation methods follow standard palpation textbooks and have not yet been reviewed line by line by a therapist; for study only. Press gently and stop if it hurts.',
  '接在這些骨頭標記上：': 'Attaches at these landmarks: ',
  '最近新增': "What's new",
  '肌肉觸診導覽': 'Muscle palpation tours',
  '一塊一塊亮起來，告訴你怎麼摸到它（8 個部位）': 'One muscle at a time, lit, with how to feel it (8 areas)',
  '骨頭標記觸診導覽': 'Bony landmark tours',
  '一個一個摸骨頭上的標記（11 個部位）': 'Feel the landmarks on the bones one by one (11 areas)',
  '測驗：摸摸看是誰': 'Quiz: feel and guess',
  '看「怎麼摸到它」的說明，猜是哪塊肌肉': 'Read how to feel a muscle and guess which one it is',
  '測驗：附著在這裡': 'Quiz: attached here',
  '看骨頭標記，選出接在那裡的肌肉': 'See a bony landmark and pick the muscle attached there',
  '說明卡：怎麼摸到它': 'Info card: how to feel it',
  '123 塊肌肉的說明卡多了觸診方法（例：縫匠肌）': 'The cards of 123 muscles say how to feel them (for example sartorius)',
  '搜尋骨頭標記': 'Search for bony landmarks',
  '搜尋找得到更多東西': 'Search finds much more', '訓練動作、伸展、身體部位、肌群、神經根、常見問題（網球肘、五十肩）都可以搜：點搜尋框看範例': 'Exercises, stretches, parts of the body, muscle groups, spinal roots and common conditions (tennis elbow, frozen shoulder): tap the search box for examples',
  '常見問題': 'Condition', '常見問題@list': 'Conditions', '{n} 個構造': '{n} structures', '1 個構造': '1 structure',
  '選一個常見問題，通常跟它有關的構造會亮起來，並用一句話說明它在哪裡。只講位置，不是診斷。': 'Pick a common condition: the structures usually involved light up, with one sentence about where it is. It shows where things are; it is not a diagnosis.',
  '常見問題清單': 'List of common conditions', '網球肘、五十肩、媽媽手…共 29 種：選一個，相關的構造會亮起來': "Tennis elbow, frozen shoulder, De Quervain's… 29 in all: pick one and the structures involved light up", '這裡只說明位置和常見相關的構造，不是診斷。有疼痛請給專業人員評估。': 'This only shows where it is and which structures are usually involved. It is not a diagnosis: with pain, have a professional assess you.',
  '在搜尋框打「髂前上棘」或 ASIS': 'Type ASIS or 髂前上棘 in the search box',
  '這樣摸到的是哪一塊肌肉？': 'Which muscle do you feel this way?',
  '只考有「怎麼摸到它」說明的肌肉（「考什麼」只看「答錯過的」）。': 'Asks only about muscles with a "How to feel it" note (of "What", only "My misses" changes it).',
  '從這裡開始肌肉觸診導覽：{name}': 'Start the muscle palpation tour here: {name}',
  '肌肉觸診導覽：一塊一塊摸肌肉': 'Muscle palpation tours: one muscle at a time',
  '每一塊會亮起來，並告訴你請對方做什麼動作來摸到它。': 'Each muscle lights up, with what to ask the person to do so you can feel it.',
  '怎麼摸到它': 'How to feel it',
  '接在這些摸得到的骨頭標記上': 'Attaches at these bony landmarks you can feel',
  '選一個訓練動作，用到的肌肉會亮起來：金色主要出力、青色幫忙、藍色負責穩住身體。': 'Pick an exercise to light up the muscles it uses: gold for the main movers, teal for helpers, blue for stabilisers.',
  '出力的那一邊': 'Working side',
  '負責穩住身體的肌肉（藍色）': 'Stabilisers (blue)',
  '重點': 'Key points',
  '裡面包含的關節動作（點一下看示範）': 'Joint movements inside this exercise (tap to watch)',
  '哪些肌肉出力是依一般肌動學和重量訓練教科書整理的，實際比例會隨姿勢、重量和個人差異改變。': 'Muscle roles follow standard kinesiology and strength-training texts; the real share of work changes with technique, load and the individual.',
  '會用到它的訓練動作': 'Exercises that use it',
  // "movements & training" view of a muscle
  '動作訓練': 'Train', '動作與訓練': 'Movements & training',
  '它參與哪些動作（點一下看示範）': 'Movements it takes part in (tap to watch)',
  '主要': 'prime mover', '幫忙': 'helper',
  '這塊肌肉不在 app 的 29 個關節動作示範裡。它的動作請看「說明」分頁的文字。': 'This muscle is not part of the 29 joint-movement demos. See the Info tab for its action.',
  '想練它，做這些最直接': 'To train it, these are the most direct',
  '動作庫裡沒有專門練它的動作。': 'The exercise library has nothing that targets it directly.',
  '這些動作也會練到它': 'These also work it',
  '這些動作裡它負責穩定': 'In these it works as a stabiliser',
  '訓練動作是一般性的參考，不是個人化的運動處方。有傷或疼痛時請先給專業人員評估。': 'These exercises are general guidance, not a personal exercise prescription. With an injury or pain, have a professional assess you first.',
  '看它參與的動作和怎麼鍛鍊': 'Its movements and how to train it',
  // exercise how-to and videos
  '用到的肌肉': 'Muscles used', '教學與影片': 'How-to & videos',
  '怎麼做': 'How to do it', '常見錯誤': 'Common mistakes', '教學影片': 'Tutorial videos',
  '中文影片': 'In Chinese', '英文影片': 'In English',
  '在 YouTube 搜尋更多影片': 'Search YouTube for more', '在 YouTube 開啟': 'Open on YouTube',
  '正在載入教學…': 'Loading the how-to…', '教學內容載入失敗，請檢查網路。': 'The how-to could not be loaded. Check your connection.',
  '這個動作還沒有教學內容。': 'There is no how-to for this exercise yet.',
  '還沒有挑到合適的影片，可以用下面的按鈕自己搜尋。': 'No suitable video picked yet. Use the button below to search yourself.',
  '影片是別人拍的 YouTube 內容，從搜尋結果挑選，不代表本站立場；影片可能被作者下架。': 'The videos are third-party YouTube content picked from search results; they do not represent this site and may be taken down by their owners.',
  // stretches
  '怎麼伸展它（點一下看步驟）': 'How to stretch it (tap for steps)',
  '伸展清單裡沒有專門伸展它的動作。': 'The stretch list has nothing aimed at it.',
  '可以摸到的骨頭標記（觸診）': 'Bony landmarks you can feel (palpation)',
  '接在這裡：': 'Attached here:',
  '在模型上標出位置': 'Mark it on the model',
  '黃點是哪一個骨頭標記？': 'Which bony landmark is the yellow dot?',
  '哪一個附著在「{name}」？': 'Which of these attaches at the {name}?',
  '附著在這裡的：{list}': 'Attached here: {list}',
  '你點的': 'Your tap',
  '結束導覽': 'End tour',
  '從這裡開始觸診導覽：{name}': 'Start the palpation tour here: {name}',
  '載入中…': 'Loading…',
  '第 {a} / {b} 個': '{a} of {b}',
  '上一個': 'Previous',
  '下一個': 'Next',
  '完成': 'Done',
  '黃點是依模型估算的位置，實際觸診以真人身體為準。': 'The yellow dot is estimated from the model; on a real person, trust what you feel.',
  '觸診導覽：一個一個摸骨頭標記': 'Palpation tours: the bony landmarks one by one',
  '數字是這一區有幾個標記。': 'The number is how many landmarks the area has.',
  '骨頭標記資料載入失敗。': 'The landmark data could not be loaded.',
  '全部標出來（{n} 個）': 'Show all on the model ({n})',
  '收起全部標記': 'Hide the landmarks',
  '已在模型上標出 {n} 個骨頭標記': 'Marked {n} landmarks on the model',
  '離標記 {n} 公分': '{n} cm from the landmark',
  '差了 {n} 公分，黃點才是它': '{n} cm off: the yellow dot is the landmark',
  '黃點才是它': 'The yellow dot is the landmark',
  '請在骨頭上點出：{name}': 'Tap this on the bone: {name}',
  '可以轉動、放大模型來找': 'Turn and zoom the model to find it',
  '骨頭標記測驗只考骨頭（「考什麼」只看「答錯過的」）。': 'The landmark quiz asks about bones only (of "What", only "My misses" changes it).',
  '這個標記附近找不到接在它上面的構造，模型上標不出來。': 'Nothing attached to this landmark lies close enough to place it on the model.',
  '已在模型上標出：{name}': 'Marked on the model: {name}',
  '這個伸展還沒有教學內容。': 'There is no how-to for this stretch yet.',
  '注意': 'Caution',
  // quiz: nerve and action questions
  '黃色的肌肉由哪一條神經支配？': 'Which nerve supplies the yellow muscle?',
  '黃色的肌肉主要負責哪一個動作？': 'Which movement is the yellow muscle a prime mover for?',
  '（也可以是：{list}）': '(also correct: {list})',
  // screen reader
  '已選：{name}': 'Selected: {name}', '選取的構造': 'Selected structure', '。': '. ', '沒有選取任何構造': 'Nothing selected',
  // home-exercise sheet
  '居家運動單': 'Home exercise sheet', '加入居家運動單': 'Add to home exercise sheet', '已在居家運動單（點一下移除）': 'On the home sheet (tap to remove)',
  '已加入居家運動單（在「工具」裡）': 'Added to the home exercise sheet (in Tools)', '已從居家運動單移除': 'Removed from the home exercise sheet',
  '訓練': 'exercise', '伸展': 'stretch', '列印': 'Print', '複製文字': 'Copy text',
  '已複製，可以貼到訊息或文件裡': 'Copied. Paste it into a message or a document.',
  '在訓練動作、伸展或按摩區的說明裡按「加入居家運動單」，就可以把它們整理成一張單子列印或複製給病人。': 'Tap "Add to home exercise sheet" on an exercise, a stretch or a massage zone to collect them into one sheet you can print or copy for a patient.',
  '動作示範與影片：{url}': 'Demonstrations and videos: {url}', '看示範：{url}': 'Watch it: {url}',
  '這是一般性的參考，請依照治療師給你的次數和強度做；有疼痛就停下來。': 'This is general guidance: follow the amount and intensity your therapist gives you, and stop if it hurts.',
  '次數／組數：': 'Reps / sets: ', '每天：': 'Per day: ',
  // recent
  '最近看過': 'Recently viewed', '清除紀錄': 'Clear history',
  // easier / harder versions
  '太難或太簡單？': 'Too hard or too easy?', '簡單版': 'Easier', '進階版': 'Harder',
  // install
  '加到主畫面（可離線使用）': 'Add to home screen (works offline)', '已加到主畫面': 'Added to the home screen',
  '想加到主畫面：在 Safari 按下方的「分享」，再選「加入主畫面」。加入後沒有網路也能打開。': 'To add it to your home screen: in Safari tap Share, then "Add to Home Screen". It then opens even without a connection.',
  // compare
  '跟另一個比較': 'Compare with another', '再點模型上另一個構造，就會並排比較': 'Now tap another structure on the model to compare them side by side',
  // flashcards
  '翻面看答案': 'Flip to see the answer', '記得了': 'I knew it', '還不熟': 'Not yet',
  '先想想它的起點、止點、動作和神經，再翻面對答案。': 'Think of its origin, insertion, action and nerve, then flip to check.',
  '先想想它是什麼、在哪裡，再翻面對答案。': 'Think of what it is and where it is, then flip to check.',
  // share one exercise
  '分享這個動作的連結': 'Share a link to this exercise', '連結已複製，傳給病人就能直接打開這個動作': 'Link copied. Send it and it opens straight on this exercise.',
  '分享這個動作的連結@mo': 'Share a link to this movement', '連結已複製，傳給病人就能直接打開這個動作@mo': 'Link copied. Send it and it opens straight on this movement.',
  '分享這個動作的連結@st': 'Share a link to this stretch', '連結已複製，傳給病人就能直接打開這個動作@st': 'Link copied. Send it and it opens straight on this stretch.', '複製這個連結傳給病人：': 'Copy this link to send:',
  // quiz
  '這個範圍的題目太少，換一個範圍試試': 'Too few structures in this range. Try another one.',
  '選好範圍就開始。答錯沒關係，答完會告訴你正確答案在哪裡。': 'Choose what to practise and start. Wrong answers are fine: you are shown the right one each time.',
  '考什麼': 'What', '哪個部位': 'Where', '怎麼考': 'How', '幾題': 'Questions',
  '這個範圍共有 {n} 個構造': 'This range has {n} structures',
  '你的最高紀錄 {n} 分': 'your best: {n}',
  '開始測驗': 'Start quiz', '{n} 分': '{n} / 100',
  '答對 {a} / {b} 題': '{a} of {b} correct', '新紀錄！': 'New best!',
  '答錯的再看一次（點一下就會帶你去看）': 'Review the ones you missed (tap to go there)',
  '全部答對，太厲害了！': 'All correct. Well done!',
  '再考一次': 'Try again', '換範圍': 'Change range',
  '第 {a} / {b} 題': 'Question {a} of {b}', '答對 {n}': '{n} correct',
  '答對了！': 'Correct!', '答案是「{name}」': 'The answer is "{name}"',
  '看成績': 'See score', '下一題': 'Next',
  '請在模型上點出：{name}': 'Tap this on the model: {name}',
  '可以轉動、放大模型來找（左右邊都算對）': 'Rotate and zoom to find it (either side counts)',
  '不知道，看答案': 'I don\'t know, show me',
  '黃色亮起來的是什麼？': 'What is the yellow structure?',
  // massage gun
  '按摩': 'Massage', '按摩槍': 'Massage gun',
  '誰來按': 'Who does it', '自己按': 'Myself', '別人幫忙按': 'A helper',
  '怎麼用': 'Basics', '按哪裡': 'Zones', '哪裡酸': 'Sore?', '五天計畫': '5-day plan',
  '運動後建議按的部位': 'Zones to treat after this activity', '這裡酸時建議按的部位': 'Zones to treat when this is sore',
  '按摩槍五天計畫': 'Massage gun: 5-day plan', '按摩區': 'Zone', '每邊@col': 'Each side', '按摩頭@col': 'Head',
  '圓球頭@cell': 'Ball', '平頭@cell': 'Flat', '軟頭@cell': 'Soft', '小圓頭@cell': 'Small',
  '一天按一組，五天按完全身，另外兩天休息。': 'One set a day covers the whole body in five days; rest on the other two.',
  '寫的時間是一邊的時間，左右兩邊都要按。': 'Times are for one side: do both sides.',
  '先開最低速，讓按摩槍浮在肌肉上慢慢移動；感覺是舒服的酸，10 分裡不超過 6 分。會刺痛、會麻就停。': 'Start at the lowest speed and let the gun float on the muscle, moving slowly. It should feel like a good ache, no more than 6 out of 10. Stop at sharp pain or tingling.',
  '按完打勾，第幾週：': 'Tick when done, week:', '自己按不到，請人幫忙': 'Out of your own reach: ask a helper',
  '姿勢和路線請看：{url}': 'Positions and paths: {url}', '；': '; ', '，': ', ',
  '帶著走': 'Take it with you', '列印這張計畫': 'Print this plan',
  '整份計畫印成一張表：每一區按多久、用哪個頭、要避開哪裡、每天按完接著做的伸展，還有四個星期的打勾格。': 'The whole plan as one table: how long for each zone, which head, what to keep off, the stretches to follow each day with, and tick boxes for four weeks.',
  '按摩槍用很快的小敲打讓肌肉放鬆。先看這六步，再到「按哪裡」看每個地方怎麼按。': 'A massage gun relaxes muscle with quick little taps. Read these six steps, then open "Zones" for each part of the body.',
  '別人幫忙按的時候': 'When someone helps you', '自己按的時候': 'When you do it yourself',
  '搭配運動': 'With exercise', '按摩頭怎麼選': 'Which head to use',
  '這些地方不要按': 'Never use it here', '有這些情況，先問醫師再用': 'Ask a doctor first if you have',
  '這些是一般的保健建議，不是治療。會痛、會麻，或不確定能不能按，請先問醫師或物理治療師。': 'This is general self-care advice, not treatment. If it hurts, tingles, or you are not sure it is safe for you, ask a doctor or physiotherapist first.',
  '全身分成 20 區。點一區，那裡的肌肉會亮起來，並告訴你姿勢、怎麼走、按多久、要避開哪裡。': 'The body in 20 zones. Tap one: its muscles light up, with the position, the path, how long, and what to keep off.',
  '在哪裡：': 'Where:', '姿勢（別人幫忙）': 'Position (with a helper)', '姿勢（自己按）': 'Position (on your own)',
  '怎麼走': 'Path', '按多久': 'How long',
  '每邊約 {time}（運動前暖身只要約 30 秒），用{head}。左右兩邊都要按。': 'About {time} a side (about 30 seconds if it is a warm-up before exercise), with {head}. Do both sides.',
  '圓球頭@use': 'the ball head', '平頭@use': 'the flat head', '軟頭@use': 'the soft head', '小圓頭@use': 'the small head',
  '{n} 秒': '{n} seconds', '{n} 分鐘': '{n} min', '每邊 {time}': '{time} a side',
  '避開': 'Keep off', '按完接著伸展': 'Stretch afterwards', '練這裡的動作（點一下看示範）': 'Exercises for this area (tap to see them)',
  '下一區：{name}': 'Next zone: {name}', '自己按不到': 'Out of your own reach', '自己比較難按到': 'Hard to reach yourself', '先按這裡': 'Start here',
  '選一個酸的地方，或剛做完的運動，就會列出建議按的部位。第一個先按，後面是附近一起按會更好的地方。': 'Pick where it is sore, or what you have just done, to see the zones to treat. Start with the first; the rest are neighbours worth doing too.',
  '運動後每一區按 1 到 2 分鐘；運動前想用的話，每一區 30 秒就好。': 'After exercise, 1 to 2 minutes per zone; before exercise, 30 seconds per zone is enough.',
  '先不要按': 'Leave it alone',
  '刺痛、紅腫發熱、會麻或沒力、跌倒或受傷之後才開始痛、晚上痛到醒過來：這些不是按摩能處理的，請先給醫師或物理治療師看。': 'Sharp pain, redness, swelling or heat, numbness or weakness, pain that began with a fall or injury, pain that wakes you at night: massage is not the answer to these. See a doctor or physiotherapist first.',
  '一週五天、每天一組，五天按完全身，另外兩天休息。寫的時間是一邊的時間，左右兩邊都要按。': 'Five days a week, one set a day, and the whole body is covered; rest on the other two. Times are for one side: do both.',
  '進度：': 'Progress:', '第 {n} 天': 'Day {n}', '約 {n} 分鐘': 'about {n} min',
  '這一週五天都按完了，剩下的日子讓身體休息。': 'All five days done this week. Let the body rest on the others.',
  '這一週按完 {n} / 5 天。接下來：第 {d} 天。': '{n} of 5 days done this week. Next: day {d}.',
  '✓ 第 {n} 天按完了（再點一下取消）': '✓ Day {n} done (tap again to undo)', '第 {n} 天按完了': 'Day {n} done',
  '接著伸展：這一天的 {n} 個伸展': 'Stretch afterwards: the {n} stretches for this day',
  '打勾的紀錄只存在這台裝置上，每個星期一會重新開始。': 'The ticks are kept on this device only and start again every Monday.',
  '搭配按摩槍（點一下看怎麼按）': 'With a massage gun (tap to see how)',
  '用按摩槍按它（點一下看怎麼按）': 'Massage gun zones for it (tap to see how)', '用按摩槍按它': 'With a massage gun',
  '按摩槍的 20 個按摩區沒有列這塊肌肉：太深、太小，或位置不適合用按摩槍的肌肉都沒有列。': 'This muscle is not in the 20 massage gun zones: muscles that are too deep, too small, or in a place where a massage gun should not go are left out.',
  '運動前每區約 30 秒，運動後每區 1 到 2 分鐘。': 'About 30 seconds per zone before the exercise, 1 to 2 minutes per zone after.',
  '開始計時': 'Start timer', '停止計時': 'Stop timer',
  '繼續計時': 'Resume', '跳過': 'Skip', '計時中可以按「暫停」，或按「跳過」直接換下一區。': ' While it runs you can press "Pause", or "Skip" to go straight to the next zone.', '已暫停：第 {side} 邊還剩 {n} 秒': 'Paused: side {side}, {n} s left', '已暫停：擺姿勢還剩 {n} 秒': 'Paused: {n} s left to get into position',
  '擺好姿勢，{n} 秒後開始': 'Get into position: starts in {n} s', '（第 {i} 區，共 {n} 區）': ' (zone {i} of {n})', '開始：{name}': 'Start: {name}',
  '第 {n} 天全部按完了，已經打勾。': 'Day {n} is finished and ticked.',
  '停止第 {n} 天的計時': 'Stop the timer for day {n}', '▶ 開始第 {n} 天：一區接一區自動計時': '▶ Start day {n}: timed zone by zone',
  '按「開始第 N 天」會一區接一區自動計時：每一區先給 10 秒擺姿勢，嗶一聲開始，再嗶一聲換邊，嗶兩聲換下一區，全部按完嗶三聲並自動打勾。': '"Start day N" times the zones one after another: 10 seconds to get into position, one beep to start, one beep to change sides, two beeps for the next zone, and three beeps at the end, when the day is ticked for you.',
  '自己按的時候會跳過按不到的區。': ' On your own, zones out of your reach are skipped.',
  '每邊 {time}。時間到會嗶一聲，提醒你換邊。': '{time} a side. A beep tells you when to change sides.',
  '第 {side} 邊：剩 {n} 秒': 'Side {side}: {n} s left', '換另一邊': 'Now the other side',
  '兩邊都按完了。': 'Both sides done.', '{name}：兩邊都按完了': '{name}: both sides done',
  '分享這個按摩區的連結': 'Share a link to this zone', '連結已複製，對方打開就會看到這個按摩區': 'Link copied. Send it and it opens straight on this zone.',
  '（別人幫忙）': ' (with a helper)', '（自己按）': ' (on your own)', '一週幾天：': 'Days a week: ',
  '按摩槍怎麼用': 'How to use a massage gun',
  '20 個按摩區、哪裡酸按哪裡、五天按完全身；自己按和別人幫忙按都有': '20 zones, what to treat for each ache, and a 5-day whole-body plan; for doing it yourself or with a helper',
};
