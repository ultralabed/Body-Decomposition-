// Static lists shown in the UI: layers, body regions, functional muscle
// groups and joint movements.
// Text that is shown to people is written as a pair: [繁體中文, English].
// Use L(pair) from i18n.js to pick the current language.

export const GROUPS = [
  { id: 'skin', name: ['皮膚', 'Skin'], hint: ['身體最外面的外衣', 'The body\'s outer coat'] },
  { id: 'm1', name: ['淺層肌肉', 'Superficial muscles'], hint: ['皮膚底下第一層，摸得到的肌肉', 'First layer under the skin — the ones you can feel'] },
  { id: 'm2', name: ['中層肌肉', 'Intermediate muscles'], hint: ['藏在淺層肌肉下面', 'Hidden under the superficial layer'] },
  { id: 'm3', name: ['深層肌肉', 'Deep muscles'], hint: ['最裡面、貼著骨頭的肌肉', 'Deepest layer, lying against the bones'] },
  { id: 'bone', name: ['骨骼', 'Bones'], hint: ['撐起身體的骨頭和牙齒', 'Bones and teeth that hold the body up'] },
  { id: 'joint', name: ['軟骨與椎間盤', 'Cartilage & discs'], hint: ['骨頭之間的軟墊：肋軟骨、椎間盤、半月板、關節唇', 'Cushions between bones: costal cartilage, discs, menisci, labra'] },
  { id: 'organ', name: ['內臟', 'Organs'], hint: ['肺、肝、胃、腸、腎…', 'Lungs, liver, stomach, intestines, kidneys…'] },
  { id: 'vessel', name: ['心臟與血管', 'Heart & vessels'], hint: ['心臟和大條的動脈、靜脈', 'The heart and the large arteries and veins'] },
  { id: 'nerve', name: ['腦與神經', 'Brain & nerves'], hint: ['大腦、小腦、腦幹，還有手腳的周邊神經', 'Cerebrum, cerebellum, brainstem and the nerves of the limbs'] },
];

export const PEEL = [['皮膚', 'Skin'], ['淺層肌', 'Superf.'], ['中層肌', 'Middle'], ['深層肌', 'Deep'], ['骨骼', 'Bones']];

export const SYS = {
  skin: ['皮膚', 'Skin'], muscle: ['肌肉', 'Muscle'], tendon: ['肌腱／韌帶／筋膜', 'Tendon / ligament / fascia'], bone: ['骨骼', 'Bone'],
  joint: ['軟骨／椎間盤', 'Cartilage / disc'], organ: ['內臟', 'Organ'], vessel: ['心血管', 'Cardiovascular'], nerve: ['神經系統', 'Nervous system'],
};
export const LAYER = { 1: ['淺層', 'Superficial'], 2: ['中層', 'Intermediate'], 3: ['深層', 'Deep'] };
export const REGION = {
  head: ['頭部', 'Head'], neck: ['頸部', 'Neck'], chest: ['胸部', 'Chest'], abdomen: ['腹部', 'Abdomen'], back: ['背部', 'Back'], pelvis: ['骨盆', 'Pelvis'],
  shoulder: ['肩部', 'Shoulder'], arm: ['上臂', 'Upper arm'], forearm: ['前臂', 'Forearm'], hand: ['手部', 'Hand'],
  hip: ['髖部', 'Hip'], thigh: ['大腿', 'Thigh'], leg: ['小腿', 'Lower leg'], foot: ['足部', 'Foot'],
};
export const REGION_ORDER = Object.keys(REGION);

// Quick jumps. `regions` = which region tags belong to it (used for
// "only show this area"); `anchor` picks the spot to frame.
// dir = direction from the body towards the camera (x: body-left, y: up, z: front).
export const REGIONS = [
  { id: 'all', name: ['全身', 'Full body'], regions: null, dir: [0, 0.05, 1] },
  { id: 'head', name: ['頭部', 'Head'], regions: ['head'], dir: [-0.45, 0.05, 1] },
  { id: 'neck', name: ['頸部', 'Neck'], regions: ['neck', 'head'], frame: ['neck'], dir: [-0.6, 0.1, 1] },
  { id: 'shoulder', name: ['肩膀', 'Shoulder'], regions: ['shoulder', 'arm', 'chest', 'back', 'neck'], anchor: 'shoulder', r: 0.2, dir: [-0.7, 0.15, 1] },
  { id: 'elbow', name: ['手肘', 'Elbow'], regions: ['arm', 'forearm'], anchor: 'elbow', r: 0.17, dir: [-0.5, 0.05, 1] },
  { id: 'hand', name: ['手腕手掌', 'Wrist & hand'], regions: ['forearm', 'hand'], anchor: 'wrist', r: 0.15, dir: [-0.3, 0.1, 1] },
  { id: 'chest', name: ['胸部', 'Chest'], regions: ['chest', 'shoulder'], frame: ['chest'], dir: [0, 0.05, 1] },
  { id: 'abdomen', name: ['腹部', 'Abdomen'], regions: ['abdomen', 'pelvis'], frame: ['abdomen'], dir: [0, 0.05, 1] },
  { id: 'back', name: ['腰背', 'Back'], regions: ['back', 'neck', 'shoulder', 'pelvis', 'hip'], frame: ['back'], dir: [0.25, 0.1, -1] },
  { id: 'hip', name: ['髖部骨盆', 'Hip & pelvis'], regions: ['hip', 'pelvis', 'thigh'], anchor: 'hip', r: 0.24, dir: [-0.8, 0.05, 0.8] },
  { id: 'knee', name: ['膝蓋', 'Knee'], regions: ['thigh', 'leg'], anchor: 'knee', r: 0.19, dir: [-0.5, 0.05, 1] },
  { id: 'ankle', name: ['足踝', 'Ankle & foot'], regions: ['leg', 'foot'], anchor: 'ankle', r: 0.17, dir: [-1, 0.2, 0.7] },
];

// Functional muscle groups. `match` is a regular expression tested against
// the English structure name (without left/right).
const G = (zh, en, kidZh, kidEn, match) => ({ name: [zh, en], kid: [kidZh, kidEn], match });
export const MUSCLE_GROUPS = [
  { cat: ['肩與上肢', 'Shoulder & upper limb'], items: [
    G('旋轉肌袖', 'Rotator cuff', '四條小肌肉像袖子一樣抱住肩膀的球，讓手臂轉動時不會跑掉。', 'Four small muscles hug the ball of the shoulder like a cuff so it stays in place when the arm moves.', '^(supraspinatus|infraspinatus muscle|teres minor|subscapularis)$'),
    G('三角肌', 'Deltoid', '蓋在肩膀上的三角形肌肉，把手臂往前、往旁邊、往後抬起來。', 'The triangle-shaped cap on the shoulder that lifts the arm forward, sideways and backward.', 'part of deltoid'),
    G('肩胛穩定肌', 'Scapular stabilisers', '把肩胛骨穩穩貼在背上的肌肉，手才有穩固的底座可以出力。', 'Muscles that hold the shoulder blade steady on the back, giving the arm a firm base to push from.', 'serratus anterior|rhomboid|part of trapezius|levator scapulae|pectoralis minor'),
    G('斜方肌', 'Trapezius', '背上像風箏的大肌肉，聳肩、夾背、把肩胛骨往下拉都靠它。', 'The big kite-shaped muscle of the upper back: it shrugs, squeezes and pulls down the shoulder blades.', 'part of trapezius'),
    G('胸大肌', 'Pectoralis major', '胸前的大扇形肌肉，做伏地挺身和抱東西時用力。', 'The large fan-shaped chest muscle that works when you do push-ups or hug something.', 'pectoralis major'),
    G('肱二頭肌', 'Biceps brachii', '上臂前面的「小老鼠」，彎手肘、翻手掌朝上。', 'The bulge on the front of the upper arm: it bends the elbow and turns the palm up.', 'biceps brachii'),
    G('肱三頭肌', 'Triceps brachii', '上臂後面的肌肉，把彎起來的手肘伸直。', 'The muscle on the back of the upper arm that straightens a bent elbow.', 'triceps brachii'),
    G('前臂屈肌群', 'Forearm flexors', '前臂掌心那一面的肌肉，彎手腕、握拳頭。', 'Muscles on the palm side of the forearm that bend the wrist and make a fist.', 'flexor carpi|palmaris longus|flexor digitorum (superficialis|profundus)|flexor pollicis longus|pronator'),
    G('前臂伸肌群', 'Forearm extensors', '前臂手背那一面的肌肉，把手腕和手指翹起來。', 'Muscles on the back of the forearm that lift the wrist and fingers.', 'extensor carpi|^extensor digitorum$|extensor digiti minimi|extensor indicis|extensor pollicis|abductor pollicis longus|brachioradialis|supinator|anconeus'),
    G('大魚際肌群', 'Thenar muscles', '大拇指根部鼓鼓的那團肉，讓拇指能和其他手指對捏。', 'The fleshy pad at the base of the thumb that lets the thumb pinch against the fingers.', 'abductor pollicis brevis|flexor pollicis brevis|opponens pollicis|adductor pollicis'),
    G('小魚際肌群', 'Hypothenar muscles', '小指根部的那團肉，負責小指的活動。', 'The pad at the base of the little finger that moves the little finger.', '(abductor digiti minimi|flexor digiti minimi brevis|opponens digiti minimi) of hand'),
  ] },
  { cat: ['軀幹與頭頸', 'Trunk, head & neck'], items: [
    G('核心肌群', 'Core', '像一個桶子包住肚子和腰，讓身體中心穩穩的。', 'A barrel of muscles around the belly and lower back that keeps the middle of the body steady.', 'transversus abdominis|multifidus|^diaphragm$|internal oblique|pubococcygeus|iliococcygeus|puborectalis|coccygeus'),
    G('腹肌群', 'Abdominal wall', '肚子前面和兩側的肌肉，彎腰、轉身、咳嗽都靠它們。', 'Muscles on the front and sides of the belly used to bend, twist and cough.', 'rectus abdominis|external oblique|internal oblique|transversus abdominis|pyramidalis'),
    G('豎脊肌', 'Erector spinae', '脊椎兩旁長長的肌肉，讓你站直、往後仰。', 'Long muscles on both sides of the spine that keep you upright and bend you backward.', 'iliocostalis|longissimus|spinalis'),
    G('深層背肌（橫突棘肌）', 'Transversospinales', '緊貼脊椎的小肌肉，一節一節微調、穩定脊椎。', 'Small muscles right on the spine that fine-tune and steady it one segment at a time.', 'multifidus|semispinalis|rotator'),
    G('骨盆底肌', 'Pelvic floor', '骨盆最下面像吊床的肌肉，托住內臟、幫忙憋尿。', 'A hammock of muscle at the bottom of the pelvis that holds up the organs and helps you hold your pee.', 'coccygeus|iliococcygeus|pubococcygeus|puborectalis|external anal sphincter'),
    G('呼吸肌', 'Muscles of respiration', '讓胸腔變大變小、把空氣吸進吐出的肌肉。', 'Muscles that make the chest bigger and smaller to breathe air in and out.', '^diaphragm$|intercostal|scalenus|serratus posterior|levatores costarum'),
    G('斜角肌', 'Scalenes', '脖子兩側的三條肌肉，側彎脖子、用力吸氣時拉高肋骨。', 'Three muscles on each side of the neck that tilt the neck and lift the ribs on a deep breath.', 'scalenus'),
    G('枕下肌群', 'Suboccipitals', '後腦勺下面的四對小肌肉，負責點頭和轉頭的細微動作。', 'Four pairs of tiny muscles under the back of the skull for small nodding and turning movements.', 'rectus capitis posterior|obliquus capitis'),
    G('咀嚼肌', 'Muscles of mastication', '讓下巴咬合、磨碎食物的肌肉。', 'Muscles that close the jaw and grind food.', 'masseter|temporalis|pterygoid'),
  ] },
  { cat: ['髖與下肢', 'Hip & lower limb'], items: [
    G('臀肌群', 'Gluteals', '屁股的三層肌肉，站起來、走路時讓骨盆不歪掉。', 'Three layers of buttock muscle that help you stand up and keep the pelvis level when you walk.', 'gluteus'),
    G('髂腰肌', 'Iliopsoas', '從腰椎和骨盆連到大腿的深層肌肉，把大腿往上抬。', 'A deep muscle from the lower spine and pelvis to the thigh that lifts the thigh up.', '^iliacus$|psoas major'),
    G('深層髖外旋肌', 'Deep external rotators', '屁股深處的六條小肌肉，把大腿向外轉。', 'Six small muscles deep in the buttock that turn the thigh outward.', 'piriformis|obturator|gemellus|quadratus femoris'),
    G('股四頭肌', 'Quadriceps femoris', '大腿前面的四條肌肉，把膝蓋伸直、踢球、爬樓梯。', 'Four muscles on the front of the thigh that straighten the knee for kicking and climbing stairs.', 'rectus femoris|vastus'),
    G('膕旁肌（腿後肌）', 'Hamstrings', '大腿後面的肌肉，彎膝蓋、把大腿往後帶。', 'Muscles on the back of the thigh that bend the knee and pull the thigh backward.', 'biceps femoris|semitendinosus|semimembranosus'),
    G('內收肌群', 'Hip adductors', '大腿內側的肌肉，把兩條腿夾起來。', 'Inner-thigh muscles that squeeze the legs together.', '^adductor (longus|brevis|magnus|minimus)$|gracilis|pectineus'),
    G('鵝足肌群', 'Pes anserinus', '三條肌肉的肌腱在膝蓋內側下方排成鵝掌的形狀。', 'Three tendons that fan out like a goose\'s foot just below the inner side of the knee.', 'sartorius|gracilis|semitendinosus'),
    G('小腿三頭肌', 'Triceps surae', '小腿肚的肌肉，墊腳尖、跳躍、往前推進。', 'The calf muscles used to stand on tiptoe, jump and push off.', 'gastrocnemius|soleus|plantaris|calcaneal tendon'),
    G('小腿前側肌群', 'Anterior compartment', '小腿前面的肌肉，把腳板和腳趾往上勾。', 'Muscles on the front of the shin that pull the foot and toes upward.', 'tibialis anterior|extensor digitorum longus|extensor hallucis longus|fibularis tertius'),
    G('腓骨肌群', 'Fibularis (peroneal) group', '小腿外側的肌肉，把腳板往外翻，預防扭到腳。', 'Muscles on the outside of the lower leg that turn the sole outward and guard against ankle sprains.', 'fibularis (longus|brevis)'),
    G('小腿後深層肌群', 'Deep posterior compartment', '小腿深處的肌肉，撐住足弓、彎腳趾。', 'Deep calf muscles that hold up the arch of the foot and curl the toes.', 'tibialis posterior|flexor digitorum longus|flexor hallucis longus|popliteus'),
    G('足底內在肌', 'Intrinsic foot muscles', '腳掌裡的小肌肉，撐住足弓、讓腳趾抓地。', 'Small muscles inside the foot that support the arch and let the toes grip the ground.', 'of foot|abductor hallucis|flexor digitorum brevis|flexor accessorius|flexor hallucis brevis|adductor hallucis|extensor (digitorum|hallucis) brevis'),
  ] },
  { cat: ['韌帶與支持帶', 'Ligaments & retinacula'], items: [
    G('膝關節韌帶', 'Knee ligaments', '把大腿骨和小腿骨綁在一起的韌帶：中間兩條十字韌帶，內外兩條副韌帶。', 'The ligaments that tie the thigh bone to the shin bone: two cruciates in the middle and a collateral on each side.', 'cruciate ligament|(tibial|fibular) collateral ligament|oblique popliteal|patellar retinaculum'),
    G('踝關節韌帶', 'Ankle ligaments', '腳踝內外兩側的韌帶。扭到腳最常傷的是外側最前面那條。', 'The ligaments on both sides of the ankle. A rolled ankle most often hurts the front one on the outer side.', 'talofibular|calcaneofibular|tibiofibular ligament|deltoid ligament of ankle|calcaneonavicular|talocalcaneal'),
    G('髖關節韌帶', 'Hip ligaments', '包住髖關節的幾條強壯韌帶，站著的時候幫你省力。', 'The strong ligaments wrapped around the hip joint that save your muscles work when you stand.', 'iliofemoral|pubofemoral|ischiofemoral|ligament of head of femur'),
    G('肩部韌帶', 'Shoulder ligaments', '把鎖骨、肩胛骨和手臂骨頭綁在一起的韌帶。', 'The ligaments that tie the collar bone, shoulder blade and arm bone together.', 'acromioclavicular|coraco-acromial|coracohumeral|coracoclavicular|glenohumeral|transverse humeral|transverse scapular|sternoclavicular|costoclavicular'),
    G('手肘與手腕韌帶', 'Elbow & wrist ligaments', '手肘內外側的副韌帶、套住橈骨頭的環，還有手腕裡的小韌帶。', 'The collateral ligaments of the elbow, the ring around the head of the radius and the small ligaments inside the wrist.', 'annular ligament|collateral ligament of elbow|radio-ulnar ligaments|radiocarpal ligament|scapholunate|lunotriquetral'),
    G('脊椎韌帶', 'Spinal ligaments', '沿著脊椎上下，把每一節骨頭綁在一起的韌帶。', 'The ligaments running up and down the spine that tie each bone to the next.', 'longitudinal ligament|ligamenta flava|interspinous ligaments|supraspinous ligament|nuchal ligament'),
    G('骨盆與薦髂韌帶', 'Pelvic & sacroiliac ligaments', '把薦骨和兩邊髖骨牢牢綁在一起的韌帶。', 'The ligaments that bind the sacrum firmly to the two hip bones.', 'sacro-iliac|sacrospinous|sacrotuberous|iliolumbar|inguinal ligament'),
    G('支持帶與腱膜', 'Retinacula & aponeuroses', '手腕、腳踝的「束帶」，還有腳底那一大片足底筋膜。', 'The straps at the wrist and ankle, and the broad plantar fascia in the sole.', 'retinaculum of (wrist|ankle)|fibular retinaculum|plantar aponeurosis'),
  ] },
];

// Joint movements. Each step bends one joint; angles in degrees.
// `prime` / `assist` are regular expressions on the English name;
// a "R:" / "L:" prefix limits the match to one side, otherwise the
// movement's own side (or both for the trunk) is used.
const S = (joint, axis, to, from = 0) => ({ joint, axis, from, to });
const M = (id, name, rom, kid, steps, view, prime, assist, extra = {}) => ({ id, name, rom, kid, steps, view, prime, assist, ...extra });
export const MOTIONS = [
  { cat: ['肩關節', 'Shoulder'], items: [
    M('sh-flex', ['肩屈曲', 'Shoulder flexion'], ['0–180°（盂肱關節約 120°，其餘靠肩胛骨上轉）', '0–180° (about 120° at the glenohumeral joint; the rest is scapular upward rotation)'], ['手臂往前舉高，像舉手發問。', 'Lift the arm forward and up, like raising your hand in class.'],
      [S('shoulder', 'flex', 110)], 'side', ['clavicular part of deltoid', 'clavicular part of pectoralis major', 'coracobrachialis'], ['biceps brachii']),
    M('sh-ext', ['肩伸展', 'Shoulder extension'], ['0–60°', '0–60°'], ['手臂往後擺，像走路時手往後甩。', 'Swing the arm backward, like the back-swing when you walk.'],
      [S('shoulder', 'flex', -50)], 'side', ['latissimus dorsi', 'teres major', 'spinal part of deltoid'], ['long head of triceps brachii']),
    M('sh-abd', ['肩外展', 'Shoulder abduction'], ['0–180°', '0–180°'], ['手臂往旁邊抬高，像小鳥張開翅膀。', 'Lift the arm out to the side, like a bird opening its wing.'],
      [S('shoulder', 'abd', 95)], 'front', ['acromial part of deltoid', 'supraspinatus'], ['clavicular part of deltoid', 'spinal part of deltoid']),
    M('sh-add', ['肩內收', 'Shoulder adduction'], ['從外展位回到身體旁', 'From the abducted position back to the side'], ['把張開的手臂夾回身體旁邊。', 'Bring the raised arm back down to your side.'],
      [S('shoulder', 'abd', 0, 90)], 'front', ['pectoralis major', 'latissimus dorsi', 'teres major'], ['coracobrachialis', 'long head of triceps brachii']),
    M('sh-er', ['肩外旋', 'Shoulder external rotation'], ['0–90°', '0–90°'], ['手肘彎著貼在身邊，把前臂往外打開。', 'With the elbow bent at your side, swing the forearm outward like opening a door.'],
      [S('elbow', 'flex', 90, 90), S('shoulder', 'rot', 60)], 'top', ['infraspinatus', 'teres minor'], ['spinal part of deltoid']),
    M('sh-ir', ['肩內旋', 'Shoulder internal rotation'], ['0–70°', '0–70°'], ['手肘彎著貼在身邊，把前臂往肚子方向關起來。', 'With the elbow bent at your side, swing the forearm in toward the belly.'],
      [S('elbow', 'flex', 90, 90), S('shoulder', 'rot', -65)], 'top', ['subscapularis', 'pectoralis major', 'latissimus dorsi', 'teres major'], ['clavicular part of deltoid']),
  ] },
  { cat: ['手肘與手腕', 'Elbow & wrist'], items: [
    M('el-flex', ['肘屈曲', 'Elbow flexion'], ['0–150°', '0–150°'], ['把手肘彎起來，像把食物送到嘴邊。', 'Bend the elbow, like bringing food to your mouth.'],
      [S('elbow', 'flex', 135)], 'side', ['^brachialis$', 'biceps brachii', 'brachioradialis'], ['pronator teres']),
    M('el-ext', ['肘伸展', 'Elbow extension'], ['從屈曲回到 0°', 'From flexion back to 0°'], ['把彎著的手肘伸直，像把東西推開。', 'Straighten the bent elbow, like pushing something away.'],
      [S('elbow', 'flex', 0, 130)], 'side', ['triceps brachii'], ['anconeus']),
    M('wr-flex', ['腕屈曲', 'Wrist flexion'], ['0–80°', '0–80°'], ['手掌往手心方向彎下去。', 'Bend the hand toward the palm side.'],
      [S('wrist', 'flex', 70)], 'side', ['flexor carpi radialis', 'flexor carpi ulnaris', 'palmaris longus'], ['flexor digitorum superficialis', 'flexor digitorum profundus']),
    M('wr-ext', ['腕伸展', 'Wrist extension'], ['0–70°', '0–70°'], ['手背往上翹，像叫人「停」的手勢。', 'Tip the back of the hand up, like a "stop" sign.'],
      [S('wrist', 'flex', -65)], 'side', ['extensor carpi radialis longus', 'extensor carpi radialis brevis', 'extensor carpi ulnaris'], ['^extensor digitorum$']),
  ] },
  { cat: ['髖關節', 'Hip'], items: [
    M('hip-flex', ['髖屈曲', 'Hip flexion'], ['0–120°', '0–120°'], ['把大腿往前抬高，像原地踏步。', 'Lift the thigh up in front, like marching on the spot.'],
      [S('knee', 'flex', 70), S('hip', 'flex', 100)], 'side', ['^iliacus$', 'psoas major', 'rectus femoris'], ['sartorius', 'tensor fasciae latae', 'pectineus']),
    M('hip-ext', ['髖伸展', 'Hip extension'], ['0–20°', '0–20°'], ['把大腿往後踢，像走路時後腳往後推。', 'Move the thigh backward, like the push-off leg when walking.'],
      [S('hip', 'flex', -25)], 'side', ['gluteus maximus', 'long head of biceps femoris', 'semitendinosus', 'semimembranosus'], ['adductor magnus']),
    M('hip-abd', ['髖外展', 'Hip abduction'], ['0–45°', '0–45°'], ['把腿往旁邊抬開。', 'Lift the leg out to the side.'],
      [S('hip', 'abd', 42)], 'front', ['gluteus medius', 'gluteus minimus'], ['tensor fasciae latae']),
    M('hip-add', ['髖內收', 'Hip adduction'], ['從外展位回到中線（可再過中線 20–30°）', 'From abduction back to the midline (and 20–30° past it)'], ['把張開的腿夾回來。', 'Bring the lifted leg back in.'],
      [S('hip', 'abd', 0, 40)], 'front', ['adductor longus', 'adductor brevis', 'adductor magnus', 'gracilis'], ['pectineus']),
    M('hip-er', ['髖外旋', 'Hip external rotation'], ['0–45°', '0–45°'], ['把大腿向外轉，腳尖朝外。', 'Turn the thigh outward so the toes point out.'],
      [S('hip', 'rot', 42)], 'front', ['piriformis', 'obturator internus', 'obturator externus', 'gemellus', 'quadratus femoris'], ['gluteus maximus', 'sartorius']),
    M('hip-ir', ['髖內旋', 'Hip internal rotation'], ['0–40°', '0–40°'], ['把大腿向內轉，腳尖朝內。', 'Turn the thigh inward so the toes point in.'],
      [S('hip', 'rot', -35)], 'front', ['gluteus minimus', 'gluteus medius'], ['tensor fasciae latae']),
  ] },
  { cat: ['膝與踝', 'Knee & ankle'], items: [
    M('kn-flex', ['膝屈曲', 'Knee flexion'], ['0–135°', '0–135°'], ['把膝蓋彎起來，腳跟靠近屁股。', 'Bend the knee so the heel moves toward the buttock.'],
      [S('knee', 'flex', 125)], 'side', ['biceps femoris', 'semitendinosus', 'semimembranosus'], ['gastrocnemius', 'gracilis', 'sartorius', 'popliteus']),
    M('kn-ext', ['膝伸展', 'Knee extension'], ['從屈曲回到 0°', 'From flexion back to 0°'], ['把彎著的膝蓋伸直，像踢球。', 'Straighten the bent knee, like kicking a ball.'],
      [S('knee', 'flex', 0, 110)], 'side', ['rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius'], []),
    M('an-df', ['踝背屈', 'Ankle dorsiflexion'], ['0–20°', '0–20°'], ['把腳板往上勾，用腳跟走路。', 'Pull the foot up toward the shin, like walking on your heels.'],
      [S('ankle', 'flex', 22)], 'side', ['tibialis anterior'], ['extensor digitorum longus', 'extensor hallucis longus', 'fibularis tertius']),
    M('an-pf', ['踝蹠屈', 'Ankle plantarflexion'], ['0–50°', '0–50°'], ['把腳板往下踩，像墊腳尖。', 'Point the foot down, like standing on tiptoe.'],
      [S('ankle', 'flex', -45)], 'side', ['gastrocnemius', 'soleus'], ['plantaris', 'tibialis posterior', 'flexor hallucis longus', 'flexor digitorum longus', 'fibularis longus', 'fibularis brevis']),
  ] },
  { cat: ['軀幹與頸部', 'Trunk & neck'], both: true, items: [
    M('tr-flex', ['軀幹前彎', 'Trunk flexion'], ['0–80°（腰椎約 40–60°）', '0–80° (about 40–60° from the lumbar spine)'], ['身體往前彎，像鞠躬。', 'Bend the body forward, like taking a bow.'],
      [S('trunk', 'flex', 55)], 'side', ['rectus abdominis'], ['external oblique', 'internal oblique', 'psoas major']),
    M('tr-ext', ['軀幹後仰', 'Trunk extension'], ['0–25°', '0–25°'], ['身體往後仰，像伸懶腰。', 'Lean the body backward, like a big stretch.'],
      [S('trunk', 'flex', -28)], 'side', ['iliocostalis', 'longissimus thoracis', 'spinalis thoracis'], ['multifidus', 'quadratus lumborum', 'semispinalis thoracis']),
    M('tr-side', ['軀幹右側彎', 'Trunk lateral flexion (right)'], ['0–35°', '0–35°'], ['身體往右邊倒，像小茶壺倒水。', 'Tip the body to the right, like a little teapot pouring.'],
      [S('trunk', 'side', 30)], 'front', ['R:quadratus lumborum', 'R:external oblique', 'R:internal oblique'], ['R:iliocostalis', 'R:longissimus thoracis', 'R:rectus abdominis']),
    M('tr-rot', ['軀幹向左旋轉', 'Trunk rotation (to the left)'], ['0–45°', '0–45°'], ['上半身轉向左邊，像回頭看後面。', 'Twist the upper body to the left, like looking behind you.'],
      [S('trunk', 'rot', 40)], 'front', ['R:external oblique', 'L:internal oblique'], ['multifidus', 'rotator']),
    M('nk-flex', ['頸前屈', 'Neck flexion'], ['0–50°', '0–50°'], ['低頭，下巴靠近胸口。', 'Nod the head down, chin toward the chest.'],
      [S('neck', 'flex', 45)], 'side', ['sternocleidomastoid', 'longus colli', 'longus capitis'], ['scalenus anterior']),
    M('nk-ext', ['頸後仰', 'Neck extension'], ['0–60°', '0–60°'], ['抬頭看天花板。', 'Look up at the ceiling.'],
      [S('neck', 'flex', -45)], 'side', ['splenius capitis', 'semispinalis capitis', 'descending part of trapezius'], ['splenius cervicis', 'rectus capitis posterior', 'longissimus capitis']),
    M('nk-side', ['頸右側彎', 'Neck lateral flexion (right)'], ['0–45°', '0–45°'], ['耳朵靠向右邊肩膀。', 'Tip the ear toward the right shoulder.'],
      [S('neck', 'side', 38)], 'front', ['R:scalenus', 'R:sternocleidomastoid'], ['R:levator scapulae', 'R:splenius capitis', 'R:descending part of trapezius']),
    M('nk-rot', ['頸向左旋轉', 'Neck rotation (to the left)'], ['0–80°', '0–80°'], ['轉頭看左邊。', 'Turn the head to look left.'],
      [S('neck', 'rot', 60)], 'front', ['R:sternocleidomastoid', 'L:splenius capitis'], ['L:obliquus capitis inferior', 'L:longissimus capitis']),
  ] },
  { cat: ['功能性動作', 'Functional movement'], both: true, items: [
    M('squat', ['深蹲', 'Squat'], ['髖 ~95°、膝 ~110°、踝背屈 ~25°', 'Hip ~95°, knee ~110°, ankle dorsiflexion ~25°'], ['像要坐椅子一樣蹲下去再站起來，腳掌一直踩在地上。', 'Sit down as if onto a chair and stand back up, keeping the feet flat on the floor.'],
      [S('ankle', 'flex', 25), S('knee', 'flex', 110), S('hip', 'flex', 97)], 'side',
      ['gluteus maximus', 'rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius'],
      ['soleus', 'adductor magnus', 'biceps femoris', 'semitendinosus', 'semimembranosus', 'iliocostalis', 'longissimus thoracis'], { planted: true }),
  ] },
];

// Pairs of opposite movements: the prime movers of one are the antagonists
// of the other.
const OPP_PAIRS = [['sh-flex', 'sh-ext'], ['sh-abd', 'sh-add'], ['sh-er', 'sh-ir'], ['el-flex', 'el-ext'], ['wr-flex', 'wr-ext'],
  ['hip-flex', 'hip-ext'], ['hip-abd', 'hip-add'], ['hip-er', 'hip-ir'], ['kn-flex', 'kn-ext'], ['an-df', 'an-pf'], ['tr-flex', 'tr-ext'], ['nk-flex', 'nk-ext']];
export const OPPOSITE = Object.fromEntries(OPP_PAIRS.flatMap(([a, b]) => [[a, b], [b, a]]));

// Peripheral nerves. `match` is tested (case-insensitive) against the English
// innervation text of each muscle when the data is built (tools/02-build-data.mjs),
// which stores the matching ids on the muscle as `nv`.
const N = (id, zh, en, match) => ({ id, name: [zh, en], match });
export const NERVES = [
  { cat: ['上肢', 'Upper limb'], items: [
    N('accessory', '副神經（第 11 對腦神經）', 'Accessory nerve (CN XI)', 'accessory nerve'),
    N('dorsal-scapular', '肩胛背神經', 'Dorsal scapular nerve', 'dorsal scapular'),
    N('long-thoracic', '胸長神經', 'Long thoracic nerve', 'long thoracic'),
    N('suprascapular', '肩胛上神經', 'Suprascapular nerve', 'suprascapular'),
    N('subscapular', '肩胛下神經', 'Subscapular nerves', 'subscapular nerve'),
    N('thoracodorsal', '胸背神經', 'Thoracodorsal nerve', 'thoracodorsal'),
    N('pectoral', '胸內側與胸外側神經', 'Medial & lateral pectoral nerves', 'pectoral nerve'),
    N('subclavius', '鎖骨下肌神經', 'Nerve to subclavius', 'nerve to subclavius'),
    N('axillary', '腋神經', 'Axillary nerve', 'axillary nerve'),
    N('musculocutaneous', '肌皮神經', 'Musculocutaneous nerve', 'musculocutaneous'),
    N('radial', '橈神經（含後骨間神經）', 'Radial nerve (incl. posterior interosseous)', 'radial nerve|posterior interosseous'),
    N('median', '正中神經（含前骨間神經）', 'Median nerve (incl. anterior interosseous)', 'median nerve|anterior interosseous'),
    N('ulnar', '尺神經', 'Ulnar nerve', 'ulnar nerve'),
  ] },
  { cat: ['下肢', 'Lower limb'], items: [
    N('femoral', '股神經', 'Femoral nerve', 'femoral nerve'),
    N('obturator', '閉孔神經', 'Obturator nerve', 'obturator nerve'),
    N('superior-gluteal', '臀上神經', 'Superior gluteal nerve', 'superior gluteal'),
    N('inferior-gluteal', '臀下神經', 'Inferior gluteal nerve', 'inferior gluteal'),
    N('sacral-branches', '薦神經叢的直接分支', 'Direct branches of the sacral plexus', 'nerve to (obturator internus|piriformis|quadratus femoris)'),
    N('tibial', '脛神經（含坐骨神經脛側）', 'Tibial nerve (incl. tibial part of sciatic)', 'tibial nerve|tibial division'),
    N('common-fibular', '腓總神經（坐骨神經腓側）', 'Common fibular part of the sciatic nerve', 'common fibular'),
    N('deep-fibular', '腓深神經', 'Deep fibular nerve', 'deep fibular'),
    N('superficial-fibular', '腓淺神經', 'Superficial fibular nerve', 'superficial fibular'),
    N('medial-plantar', '足底內側神經', 'Medial plantar nerve', 'medial plantar'),
    N('lateral-plantar', '足底外側神經', 'Lateral plantar nerve', 'lateral plantar'),
  ] },
  { cat: ['頭頸與軀幹', 'Head, neck & trunk'], items: [
    N('facial', '顏面神經（第 7 對腦神經）', 'Facial nerve (CN VII)', 'facial nerve'),
    N('trigeminal', '三叉神經下頜支（V3）', 'Mandibular division of the trigeminal nerve (V3)', 'mandibular nerve|mandibular division|V3'),
    N('cervical', '頸神經前支（含頸襻）', 'Anterior rami of cervical nerves (incl. ansa cervicalis)', 'ansa cervicalis|hypoglossal|anterior rami of (the )?cervical|anterior rami of C\\d|anterior rami \\(lateral part\\)'),
    N('suboccipital', '枕下神經', 'Suboccipital nerve', 'suboccipital nerve'),
    N('phrenic', '膈神經', 'Phrenic nerve', 'phrenic nerve'),
    N('intercostal', '肋間神經（含胸腹神經、肋下神經）', 'Intercostal, thoracoabdominal & subcostal nerves', 'intercostal nerve|thoracoabdominal|subcostal'),
    N('lumbar-branches', '腰神經叢的直接分支', 'Direct branches of the lumbar plexus', 'anterior rami of (the )?lumbar|anterior rami of T12'),
    N('posterior-rami', '脊神經後支', 'Posterior rami of spinal nerves', 'posterior rami|posterior ramus'),
    N('pudendal', '陰部神經與骨盆底分支', 'Pudendal nerve & pelvic floor branches', 'pudendal|levator ani|anterior rami of the sacral'),
  ] },
];
// What each spinal root is tested by at the bedside: the key sensory point and
// key muscle follow the international standard for classifying spinal cord
// injury (ISNCSCI); reflexes are the usual textbook levels. `keys` are model
// keys of the key muscles (shown as chips). `at` is where the skin point is
// marked on the model: [structure key, optional regex on one of its landmarks'
// English names]; without a landmark the dot sits at the structure's centre.
export const ROOT_FACTS = {
  C2: { at: ['occipital bone', 'external occipital protuberance'], skin: ['後腦勺（枕外隆凸旁邊）', 'Back of the head, beside the external occipital protuberance'] },
  C3: { at: ['first rib', 'supraclavicular'], skin: ['鎖骨上窩', 'Supraclavicular fossa'], move: ['和 C4、C5 一起管橫膈（呼吸）', 'With C4 and C5 it supplies the diaphragm (breathing)'], keys: ['diaphragm'] },
  C4: { at: ['clavicle', 'acromial end'], skin: ['肩鎖關節上方（肩膀頂端）', 'Over the acromioclavicular joint (top of the shoulder)'], move: ['橫膈的主要來源（C3–C5）', 'Main supply of the diaphragm (C3–C5)'], keys: ['diaphragm'] },
  C5: { at: ['humerus', 'lateral epicondyle'], skin: ['手肘前面的外側（上臂外側）', 'Outer side of the front of the elbow (lateral arm)'], move: ['彎手肘', 'Bending the elbow'], keys: ['long head of biceps brachii', 'short head of biceps brachii', 'brachialis'], reflex: ['肱二頭肌反射（C5–C6）', 'Biceps reflex (C5–C6)'] },
  C6: { at: ['proximal phalanx of thumb'], skin: ['拇指', 'Thumb'], move: ['手腕往手背翹', 'Extending the wrist'], keys: ['extensor carpi radialis longus', 'extensor carpi radialis brevis'], reflex: ['肱橈肌反射（C5–C6）', 'Brachioradialis reflex (C5–C6)'] },
  C7: { at: ['proximal phalanx of middle finger'], skin: ['中指', 'Middle finger'], move: ['伸直手肘', 'Straightening the elbow'], keys: ['long head of triceps brachii', 'lateral head of triceps brachii', 'medial head of triceps brachii'], reflex: ['肱三頭肌反射（C7–C8）', 'Triceps reflex (C7–C8)'] },
  C8: { at: ['proximal phalanx of little finger'], skin: ['小指', 'Little finger'], move: ['彎手指（中指的指尖）', 'Bending the fingers (tip of the middle finger)'], keys: ['flexor digitorum profundus'] },
  T1: { at: ['humerus', 'medial epicondyle'], skin: ['手肘前面的內側', 'Inner side of the front of the elbow'], move: ['小指往外張開', 'Spreading the little finger'], keys: ['abductor digiti minimi of hand'] },
  T2: { at: ['second rib', 'axilla'], skin: ['腋窩頂端', 'Apex of the armpit'] },
  T4: { at: ['body of sternum', 'anterior surface'], skin: ['乳頭高度', 'Nipple level'] },
  T6: { at: ['xiphoid process', 'xiphoid'], skin: ['劍突高度', 'Level of the xiphoid process'] },
  T10: { skin: ['肚臍高度', 'Level of the navel'] },
  T12: { at: ['inguinal ligament'], skin: ['腹股溝韌帶中點', 'Midpoint of the inguinal ligament'] },
  L1: { skin: ['大腿最上面的前側（腹股溝下方）', 'Top of the front of the thigh, just below the groin'] },
  L2: { at: ['rectus femoris'], skin: ['大腿前面中段', 'Middle of the front of the thigh'], move: ['抬大腿（屈髖）', 'Lifting the thigh (hip flexion)'], keys: ['psoas major', 'iliacus'] },
  L3: { at: ['femur', 'medial epicondyle'], skin: ['膝蓋內側（股骨內髁）', 'Inner side of the knee (medial femoral condyle)'], move: ['伸直膝蓋', 'Straightening the knee'], keys: ['rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius'], reflex: ['膝反射（L3–L4）', 'Knee jerk (L3–L4)'] },
  L4: { at: ['tibia', 'medial malleolus'], skin: ['內踝', 'Medial malleolus'], move: ['腳掌往上勾', 'Pulling the foot up (ankle dorsiflexion)'], keys: ['tibialis anterior'], reflex: ['膝反射（L3–L4）', 'Knee jerk (L3–L4)'] },
  L5: { at: ['proximal phalanx of third toe'], skin: ['腳背（第三蹠趾關節處）', 'Top of the foot at the third toe joint'], move: ['大腳趾往上翹', 'Lifting the big toe'], keys: ['extensor hallucis longus'] },
  S1: { at: ['calcaneus', 'lateral surface'], skin: ['腳跟外側', 'Outer side of the heel'], move: ['踮腳尖', 'Rising onto the toes (ankle plantarflexion)'], keys: ['medial head of gastrocnemius', 'lateral head of gastrocnemius', 'soleus'], reflex: ['跟腱反射（S1–S2）', 'Ankle jerk (S1–S2)'] },
  S2: { skin: ['膝窩正中', 'Middle of the back of the knee'], move: ['和 S3、S4 一起管膀胱、直腸和骨盆底', 'With S3 and S4 it supplies the bladder, rectum and pelvic floor'] },
  S3: { at: ['hip bone', 'ischial tuberosity'], skin: ['坐骨粗隆（臀部下緣）', 'Over the ischial tuberosity (lower buttock)'], move: ['和 S2、S4 一起管膀胱、直腸和骨盆底', 'With S2 and S4 it supplies the bladder, rectum and pelvic floor'] },
  S4: { skin: ['肛門周圍', 'Around the anus'], move: ['和 S2、S3 一起管膀胱、直腸和骨盆底', 'With S2 and S3 it supplies the bladder, rectum and pelvic floor'] },
  S5: { skin: ['肛門周圍', 'Around the anus'] },
};
export const ROOTS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12', 'L1', 'L2', 'L3', 'L4', 'L5', 'S1', 'S2', 'S3', 'S4', 'S5'];

// Strength-training exercises: which muscles do the work.
// prime = main movers, assist = helpers, stab = stabilisers.
// Patterns are regular expressions on the English name. They refer to the
// working side unless prefixed: "B:" both sides, "O:" the opposite side.
// `joints` lists related joint movements (ids from MOTIONS).
const X = (id, name, kid, note, view, prime, assist, stab, joints) => ({ id, name, kid, note, view, prime, assist, stab, joints });
export const EXERCISES = [
  X('bss', ['保加利亞分腿蹲', 'Bulgarian split squat'],
    ['後腳放在椅子上，用前腳蹲下去再站起來，一次練一條腿。', 'Put the back foot up on a bench, then squat down and stand up on the front leg: one leg at a time.'],
    ['前腳的臀大肌和股四頭肌出力最多。臀中肌負責不讓骨盆歪掉、膝蓋往內倒。後腳的股直肌和髂腰肌這時是被拉長的。身體越往前傾，臀部和腿後出力越多；身體越直，股四頭肌出力越多。',
      'The gluteus maximus and quadriceps of the front leg do most of the work. Gluteus medius keeps the pelvis level and stops the knee falling inward. On the rear leg, rectus femoris and iliopsoas are being lengthened. Leaning the trunk forward shifts work to the glutes and hamstrings; staying upright shifts it to the quadriceps.'],
    'side',
    ['gluteus maximus', 'rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius'],
    ['adductor magnus', 'long head of biceps femoris', 'semitendinosus', 'semimembranosus', 'soleus'],
    ['gluteus medius', 'gluteus minimus', 'tensor fasciae latae', 'B:transversus abdominis', 'B:external oblique', 'B:iliocostalis lumborum', 'B:longissimus thoracis', 'B:multifidus'],
    ['hip-ext', 'kn-ext']),
  X('ohp', ['單手肩推', 'Single-arm shoulder press'],
    ['一隻手把重量從肩膀旁邊往上推到頭頂。', 'Push a weight from beside the shoulder straight up overhead with one arm.'],
    ['三角肌前束和中束把手臂抬起來，肱三頭肌把手肘伸直。要推到頭頂，肩胛骨必須往上轉，這靠前鋸肌和上、下斜方肌。因為只有一邊拿重量，另一側的腹斜肌和腰方肌要出力，身體才不會歪向一邊。',
      'The front and middle deltoid raise the arm and triceps straightens the elbow. Reaching overhead needs the shoulder blade to rotate upward, which is done by serratus anterior with the upper and lower trapezius. Because the load is on one side, the obliques and quadratus lumborum of the other side work to stop the trunk leaning over.'],
    'front',
    ['clavicular part of deltoid', 'acromial part of deltoid', 'triceps brachii'],
    ['clavicular part of pectoralis major', 'serratus anterior', 'descending part of trapezius', 'ascending part of trapezius', 'supraspinatus'],
    ['infraspinatus', 'teres minor', 'subscapularis', 'O:external oblique', 'O:internal oblique', 'O:quadratus lumborum', 'B:transversus abdominis'],
    ['sh-abd', 'sh-flex', 'el-ext']),
  X('sldl', ['單腿硬舉', 'Single-leg deadlift'],
    ['單腳站著，身體往前彎、另一隻腳往後抬，再用屁股的力量站直。', 'Stand on one leg, hinge forward as the other leg lifts behind you, then use your bottom muscles to stand tall again.'],
    ['站立腳的臀大肌和膕旁肌負責把身體拉回直立。臀中肌讓骨盆保持水平、不往旁邊掉。豎脊肌讓背保持平直。小腿和足部的肌肉一直在微調平衡。',
      'Gluteus maximus and the hamstrings of the standing leg pull the trunk back upright. Gluteus medius keeps the pelvis level so it does not drop to the side. The erector spinae keep the back flat, and the lower-leg and foot muscles make constant small corrections for balance.'],
    'back',
    ['gluteus maximus', 'long head of biceps femoris', 'semitendinosus', 'semimembranosus'],
    ['adductor magnus', 'B:iliocostalis lumborum', 'B:longissimus thoracis', 'B:^spinalis thoracis$'],
    ['gluteus medius', 'gluteus minimus', 'B:multifidus', 'B:quadratus lumborum', 'B:transversus abdominis', 'tibialis posterior', 'tibialis anterior', 'fibularis longus', 'fibularis brevis', 'soleus'],
    ['hip-ext']),
  X('bench', ['單手臥推', 'Single-arm bench press'],
    ['躺在椅子上，用一隻手把重量從胸口旁邊往上推。', 'Lie on a bench and push a weight up from beside the chest with one arm.'],
    ['胸大肌把手臂往身體中間推，三角肌前束幫忙，肱三頭肌把手肘伸直。旋轉肌袖把肩膀的球穩在窩裡。因為只有一邊在推，身體會想往一邊轉，另一側的腹斜肌要出力抵抗。',
      'Pectoralis major drives the arm toward the midline, the front deltoid helps, and triceps straightens the elbow. The rotator cuff keeps the ball of the shoulder centred in its socket. With the load on one side the trunk wants to roll, so the obliques work to resist the rotation.'],
    'front',
    ['pectoralis major'],
    ['clavicular part of deltoid', 'triceps brachii', 'serratus anterior', 'coracobrachialis'],
    ['supraspinatus', 'infraspinatus', 'teres minor', 'subscapularis', 'O:external oblique', 'internal oblique', 'B:transversus abdominis'],
    ['sh-flex', 'el-ext']),
  X('row', ['單手划船', 'Single-arm row'],
    ['身體往前傾，用一隻手把重量拉向腰邊，像在拉割草機的繩子。', 'Lean forward and pull a weight up toward your waist with one arm, like starting a lawnmower.'],
    ['先把肩胛骨往後夾（菱形肌、中斜方肌），再用背闊肌把手肘往後拉；肱二頭肌、肱肌、肱橈肌幫忙彎手肘。豎脊肌和腹斜肌負責不讓身體跟著轉。前臂屈肌負責握緊。',
      'First squeeze the shoulder blade back (rhomboids and middle trapezius), then latissimus dorsi pulls the elbow backward while biceps, brachialis and brachioradialis bend the elbow. The erector spinae and obliques stop the trunk from twisting, and the forearm flexors hold the grip.'],
    'back',
    ['latissimus dorsi', 'rhomboid major', 'rhomboid minor', 'transverse part of trapezius'],
    ['teres major', 'spinal part of deltoid', 'ascending part of trapezius', 'biceps brachii', '^brachialis$', 'brachioradialis'],
    ['infraspinatus', 'teres minor', 'B:iliocostalis lumborum', 'B:longissimus thoracis', 'B:multifidus', 'O:external oblique', 'internal oblique', 'flexor digitorum superficialis', 'flexor digitorum profundus'],
    ['sh-ext', 'el-flex']),
];

// ---- more exercises, so that most muscles have something that trains them.
// `both: true` = a two-sided exercise (patterns then mean both sides).
// `cat` groups the list in the UI.
export const EXERCISE_CATS = [
  { id: 'mine', name: ['我的訓練', 'My training'] },
  { id: 'lower', name: ['下肢', 'Lower body'] },
  { id: 'upper', name: ['上肢與肩胛', 'Upper body & shoulder blade'] },
  { id: 'core', name: ['核心與頸部', 'Core & neck'] },
  { id: 'face', name: ['臉、下顎與吞嚥', 'Face, jaw & swallowing'] },
];
for (const x of EXERCISES) x.cat = 'mine';
const E = (id, cat, both, name, kid, view, prime, assist = [], stab = [], joints = []) => ({ id, cat, both, name, kid, view, prime, assist, stab, joints });
EXERCISES.push(
  // lower body
  E('squat', 'lower', true, ['深蹲', 'Squat'], ['像要坐椅子一樣蹲下去再站起來，兩腳一起出力。', 'Sit down as if onto a chair and stand back up, both legs working together.'], 'side',
    ['gluteus maximus', 'rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius'],
    ['adductor magnus', 'biceps femoris', 'semitendinosus', 'semimembranosus', 'soleus'],
    ['iliocostalis lumborum', 'longissimus thoracis', 'multifidus', 'transversus abdominis', 'external oblique', 'gluteus medius'], ['hip-ext', 'kn-ext']),
  E('deadlift', 'lower', true, ['硬舉', 'Deadlift'], ['背打直，用屁股和腿後的力量把地上的重量拉起來。', 'With a flat back, use your bottom and the back of your thighs to lift a weight off the floor.'], 'back',
    ['gluteus maximus', 'biceps femoris', 'semitendinosus', 'semimembranosus', 'iliocostalis lumborum', 'longissimus thoracis'],
    ['adductor magnus', 'rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius', 'latissimus dorsi', 'descending part of trapezius', 'transverse part of trapezius'],
    ['multifidus', 'quadratus lumborum', 'transversus abdominis', 'external oblique', 'rhomboid major', 'flexor digitorum superficialis', 'flexor digitorum profundus'], ['hip-ext']),
  E('bridge', 'lower', true, ['臀推／橋式', 'Hip thrust / glute bridge'], ['躺著把屁股往上頂高，夾緊屁股。', 'Lie on your back and push your hips up high, squeezing your bottom.'], 'side',
    ['gluteus maximus'], ['biceps femoris', 'semitendinosus', 'semimembranosus', 'adductor magnus'], ['gluteus medius', 'transversus abdominis', 'iliocostalis lumborum', 'multifidus'], ['hip-ext']),
  E('hip-abd', 'lower', false, ['側躺抬腿／彈力帶側走', 'Side-lying leg raise / banded side step'], ['把腿往旁邊抬開，練屁股側邊。', 'Lift the leg out to the side to work the side of your bottom.'], 'side',
    ['gluteus medius', 'gluteus minimus'], ['tensor fasciae latae', 'gluteus maximus'], ['quadratus lumborum', 'external oblique', 'internal oblique'], ['hip-abd']),
  E('clamshell', 'lower', false, ['蚌殼式', 'Clamshell'], ['側躺、膝蓋彎著，像蚌殼一樣把上面的膝蓋打開。', 'Lie on your side with knees bent and open the top knee like a clam.'], 'back',
    ['piriformis', 'obturator internus', 'obturator externus', 'gemellus', 'quadratus femoris', 'gluteus medius'], ['gluteus maximus', 'gluteus minimus'], ['external oblique', 'multifidus'], ['hip-er']),
  E('adductor', 'lower', true, ['夾球／哥本哈根側棒式', 'Adductor squeeze / Copenhagen plank'], ['兩腿往中間夾緊，練大腿內側。', 'Squeeze the legs together to work the inner thighs.'], 'front',
    ['adductor longus', 'adductor brevis', 'adductor magnus', 'gracilis'], ['pectineus', 'adductor minimus'], ['external oblique', 'internal oblique', 'transversus abdominis'], ['hip-add']),
  E('leg-ext', 'lower', true, ['腿伸展', 'Leg extension'], ['坐著把小腿往前踢直，專門練大腿前面。', 'Sitting down, straighten the knee against resistance to work the front of the thigh.'], 'front',
    ['rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius'], [], [], ['kn-ext']),
  E('leg-curl', 'lower', true, ['腿彎舉／北歐腿彎舉', 'Hamstring curl / Nordic curl'], ['把腳跟往屁股方向彎，專門練大腿後面。', 'Bend the heel toward your bottom to work the back of the thigh.'], 'back',
    ['biceps femoris', 'semitendinosus', 'semimembranosus'], ['gastrocnemius', 'gracilis', 'sartorius', 'popliteus'], [], ['kn-flex']),
  E('calf-raise', 'lower', true, ['提踵（墊腳尖）', 'Calf raise'], ['站著把腳跟抬高、墊起腳尖。膝蓋彎著做會更練到比目魚肌。', 'Stand and rise up onto your toes. Doing it with bent knees works soleus more.'], 'back',
    ['gastrocnemius', 'soleus'], ['plantaris', 'tibialis posterior', 'fibularis longus', 'fibularis brevis', 'flexor hallucis longus', 'flexor digitorum longus'], [], ['an-pf']),
  E('toe-raise', 'lower', true, ['勾腳尖（脛前肌抬腳）', 'Toe raise / tibialis raise'], ['腳跟踩地，把腳尖往上勾。', 'Keep the heels down and pull the toes up toward the shins.'], 'front',
    ['tibialis anterior'], ['extensor digitorum longus', 'extensor hallucis longus', 'fibularis tertius'], [], ['an-df']),
  E('knee-raise', 'lower', true, ['抬膝／懸吊抬腿', 'Knee raise / hanging leg raise'], ['把膝蓋往胸口抬高，練把大腿抬起來的肌肉。', 'Lift the knees toward the chest to work the muscles that raise the thigh.'], 'front',
    ['^iliacus$', 'psoas major', 'rectus femoris'], ['sartorius', 'tensor fasciae latae', 'pectineus', 'rectus abdominis'], ['external oblique', 'transversus abdominis'], ['hip-flex']),
  E('eversion', 'lower', false, ['彈力帶足外翻', 'Banded ankle eversion'], ['用彈力帶套住腳，把腳板往外翻，預防扭到腳。', 'With a band around the foot, turn the sole outward. It helps protect against ankle sprains.'], 'side',
    ['fibularis longus', 'fibularis brevis'], ['fibularis tertius', 'extensor digitorum longus']),
  E('short-foot', 'lower', true, ['縮足運動', 'Short-foot exercise'], ['腳趾不捲起來，把足弓往上拱，練腳掌裡的小肌肉。', 'Without curling the toes, draw the arch of the foot upward to work the small muscles inside the foot.'], 'side',
    ['abductor hallucis', 'flexor digitorum brevis', 'flexor hallucis brevis', 'flexor accessorius'], ['tibialis posterior', 'abductor digiti minimi of foot', 'lumbrical of foot']),
  // upper body and shoulder blade
  E('push-up', 'upper', true, ['伏地挺身', 'Push-up'], ['趴著用手把身體推離地面。', 'Face down, push your body away from the floor with your arms.'], 'front',
    ['pectoralis major', 'triceps brachii', 'clavicular part of deltoid'], ['serratus anterior', 'coracobrachialis', 'anconeus'],
    ['rectus abdominis', 'transversus abdominis', 'external oblique', 'infraspinatus', 'subscapularis', 'gluteus maximus'], ['sh-flex', 'el-ext']),
  E('pull-up', 'upper', true, ['引體向上／滑輪下拉', 'Pull-up / lat pulldown'], ['抓著單槓把身體往上拉，或坐著把橫桿往下拉。', 'Hang from a bar and pull yourself up, or sit and pull a bar down.'], 'back',
    ['latissimus dorsi', 'teres major'], ['biceps brachii', '^brachialis$', 'brachioradialis', 'rhomboid major', 'rhomboid minor', 'ascending part of trapezius', 'transverse part of trapezius', 'spinal part of deltoid', 'pectoralis minor'],
    ['infraspinatus', 'teres minor', 'rectus abdominis', 'flexor digitorum superficialis', 'flexor digitorum profundus'], ['sh-add', 'el-flex']),
  E('lateral-raise', 'upper', true, ['側平舉', 'Lateral raise'], ['手臂往兩旁抬到跟肩膀一樣高。', 'Lift the arms out to the sides up to shoulder height.'], 'front',
    ['acromial part of deltoid', 'supraspinatus'], ['clavicular part of deltoid', 'spinal part of deltoid', 'descending part of trapezius', 'serratus anterior'], ['infraspinatus', 'subscapularis'], ['sh-abd']),
  E('reverse-fly', 'upper', true, ['反向飛鳥／面拉', 'Reverse fly / face pull'], ['身體前傾，手臂往後張開，把肩胛骨往中間夾。', 'Leaning forward, open the arms backward and squeeze the shoulder blades together.'], 'back',
    ['spinal part of deltoid', 'transverse part of trapezius', 'rhomboid major', 'rhomboid minor'], ['infraspinatus', 'teres minor', 'ascending part of trapezius'], ['iliocostalis', 'longissimus thoracis']),
  E('ext-rot', 'upper', false, ['彈力帶肩外旋', 'Banded external rotation'], ['手肘貼在身邊，把前臂往外打開，練旋轉肌袖後面兩條。', 'Elbow tucked at your side, swing the forearm outward to work the two cuff muscles at the back.'], 'back',
    ['infraspinatus', 'teres minor'], ['spinal part of deltoid'], ['supraspinatus', 'transverse part of trapezius', 'rhomboid major'], ['sh-er']),
  E('int-rot', 'upper', false, ['彈力帶肩內旋', 'Banded internal rotation'], ['手肘貼在身邊，把前臂往肚子方向拉，練肩胛下肌。', 'Elbow tucked at your side, pull the forearm in toward the belly to work subscapularis.'], 'front',
    ['subscapularis'], ['pectoralis major', 'latissimus dorsi', 'teres major', 'clavicular part of deltoid'], [], ['sh-ir']),
  E('shrug', 'upper', true, ['聳肩', 'Shrug'], ['手拿重量，把肩膀往耳朵方向聳高。', 'Holding weights, lift the shoulders up toward the ears.'], 'back',
    ['descending part of trapezius', 'levator scapulae'], ['rhomboid major', 'rhomboid minor', 'transverse part of trapezius'], ['flexor digitorum superficialis', 'flexor digitorum profundus']),
  E('push-up-plus', 'upper', true, ['伏地挺身加強版／靠牆滑動', 'Push-up plus / wall slide'], ['手伸直後再把背往上頂一點，讓肩胛骨往前滑，練前鋸肌。', 'With arms straight, push a little further so the shoulder blades slide forward. This targets serratus anterior.'], 'side',
    ['serratus anterior'], ['pectoralis minor', 'pectoralis major', 'ascending part of trapezius'], ['rectus abdominis', 'transversus abdominis']),
  E('prone-y', 'upper', true, ['俯臥 Y 字上舉', 'Prone Y raise'], ['趴著，手臂往斜上方抬成 Y 字，練下斜方肌。', 'Lying face down, lift the arms up and out into a Y to work the lower trapezius.'], 'back',
    ['ascending part of trapezius'], ['transverse part of trapezius', 'serratus anterior', 'spinal part of deltoid', 'infraspinatus', 'supraspinatus'], ['iliocostalis thoracis', 'longissimus thoracis']),
  E('curl', 'upper', true, ['二頭彎舉', 'Biceps curl'], ['手拿重量把手肘彎起來。手掌朝內（錘式）會更練到肱橈肌。', 'Bend the elbow holding a weight. With the palm facing in (hammer curl) brachioradialis works harder.'], 'front',
    ['biceps brachii', '^brachialis$'], ['brachioradialis', 'pronator teres'], ['clavicular part of deltoid', 'flexor carpi radialis'], ['el-flex']),
  E('triceps-ext', 'upper', true, ['三頭下壓／過頭伸展', 'Triceps pushdown / overhead extension'], ['把彎著的手肘用力伸直。手舉過頭做會更練到長頭。', 'Straighten the bent elbow against resistance. Doing it overhead works the long head more.'], 'back',
    ['triceps brachii'], ['anconeus'], [], ['el-ext']),
  E('wrist-curl', 'upper', true, ['腕屈曲彎舉', 'Wrist curl'], ['前臂放在桌上、手心朝上，把手腕往上捲。', 'Forearm on a table, palm up, curl the wrist upward.'], 'front',
    ['flexor carpi radialis', 'flexor carpi ulnaris', 'palmaris longus'], ['flexor digitorum superficialis', 'flexor digitorum profundus'], [], ['wr-flex']),
  E('rev-wrist-curl', 'upper', true, ['腕伸展彎舉', 'Reverse wrist curl'], ['前臂放在桌上、手心朝下，把手背往上翹。常用來練網球肘相關的肌肉。', 'Forearm on a table, palm down, lift the back of the hand. Often used for the muscles involved in tennis elbow.'], 'back',
    ['extensor carpi radialis', 'extensor carpi ulnaris'], ['^extensor digitorum$', 'extensor digiti minimi', 'extensor indicis'], [], ['wr-ext']),
  E('grip', 'upper', true, ['握力訓練', 'Grip squeeze'], ['用力捏握力器或握住重物不放。', 'Squeeze a gripper hard, or hold on to something heavy.'], 'front',
    ['flexor digitorum superficialis', 'flexor digitorum profundus', 'flexor pollicis longus'], ['adductor pollicis', 'flexor pollicis brevis', 'opponens pollicis', 'flexor digiti minimi brevis of hand', 'palmar interossei', 'lumbricals of hand'], ['extensor carpi radialis']),
  E('pro-sup', 'upper', true, ['前臂旋前旋後（握錘子轉）', 'Forearm pronation / supination'], ['手握錘子，把手掌轉朝下再轉朝上。', 'Holding a hammer, turn the palm down and then up.'], 'front',
    ['pronator teres', 'pronator quadratus', 'supinator'], ['biceps brachii', 'brachioradialis']),
  E('finger-band', 'upper', true, ['手指張開（橡皮筋）', 'Finger spread with a band'], ['把橡皮筋套在手指上，用力把手指和拇指張開。', 'Put a rubber band around the fingers and thumb and spread them apart.'], 'back',
    ['dorsal interossei of hand', 'abductor digiti minimi of hand', '^extensor digitorum$'], ['abductor pollicis brevis', 'abductor pollicis longus', 'extensor pollicis brevis', 'extensor pollicis longus', 'extensor indicis']),
  E('towel-curl', 'lower', true, ['腳趾抓毛巾', 'Towel curl'], ['用腳趾把地上的毛巾一點一點抓過來。', 'Use your toes to scrunch a towel toward you along the floor.'], 'side',
    ['flexor digitorum brevis', 'flexor hallucis brevis', 'flexor digitorum longus', 'flexor hallucis longus'], ['lumbrical of foot', 'plantar interosseous of foot', 'dorsal interossei of foot', 'adductor hallucis', 'flexor digiti minimi brevis of foot', 'flexor accessorius']),
  // core and neck
  E('crunch', 'core', true, ['捲腹', 'Crunch / curl-up'], ['躺著把上半身捲起來一點，肚子用力。', 'Lying on your back, curl the upper body up a little using the tummy muscles.'], 'front',
    ['rectus abdominis'], ['external oblique', 'internal oblique', 'pyramidalis'], [], ['tr-flex']),
  E('plank', 'core', true, ['棒式／死蟲式', 'Plank / dead bug'], ['身體撐成一直線不動，肚子收緊。', 'Hold the body in one straight line without moving, tummy pulled in.'], 'front',
    ['transversus abdominis', 'rectus abdominis'], ['external oblique', 'internal oblique'], ['serratus anterior', 'gluteus maximus', 'rectus femoris', 'multifidus']),
  E('side-plank', 'core', false, ['側棒式', 'Side plank'], ['側躺用一隻手肘把身體撐起來成一直線，練身體側邊。', 'On your side, prop the body up on one elbow in a straight line to work the side of the trunk.'], 'front',
    ['external oblique', 'internal oblique', 'quadratus lumborum'], ['gluteus medius', 'gluteus minimus', 'B:transversus abdominis'], ['B:rectus abdominis', 'iliocostalis lumborum', 'serratus anterior'], ['tr-side']),
  E('twist', 'core', true, ['俄羅斯轉體／抗旋轉推', 'Russian twist / Pallof press'], ['坐著把上半身左右轉，或站著抵抗彈力帶把你拉歪。', 'Sitting, turn the trunk from side to side; or stand and resist a band that tries to twist you.'], 'front',
    ['external oblique', 'internal oblique'], ['rectus abdominis', 'transversus abdominis', 'multifidus', 'rotator'], [], ['tr-rot']),
  E('bird-dog', 'core', true, ['鳥狗式', 'Bird dog'], ['四足跪姿，把對側的手和腳同時伸直，背不能晃。', 'On hands and knees, stretch out the opposite arm and leg together without letting the back wobble.'], 'back',
    ['multifidus', 'iliocostalis lumborum', 'longissimus thoracis'], ['gluteus maximus', 'semispinalis thoracis', 'rotator'], ['transversus abdominis', 'external oblique', 'internal oblique', 'gluteus medius']),
  E('back-ext', 'core', true, ['背伸展／超人式', 'Back extension / superman'], ['趴著把上半身往上抬離地面。', 'Lying face down, lift the upper body off the floor.'], 'back',
    ['iliocostalis', 'longissimus thoracis', '^spinalis thoracis$'], ['multifidus', 'semispinalis thoracis', 'gluteus maximus', 'biceps femoris', 'semitendinosus', 'semimembranosus', 'quadratus lumborum'], [], ['tr-ext']),
  E('breathing', 'core', true, ['腹式呼吸', 'Diaphragmatic breathing'], ['吸氣時讓肚子鼓起來，練最主要的呼吸肌。', 'Let the belly rise as you breathe in. This works the main breathing muscle.'], 'front',
    ['^diaphragm$'], ['external intercostal', 'scalenus', 'transversus abdominis']),
  E('kegel', 'core', true, ['凱格爾運動', 'Pelvic floor (Kegel) exercise'], ['像憋尿一樣把骨盆底往上收緊，停一下再放鬆。', 'Tighten and lift the pelvic floor as if holding in pee, hold, then relax.'], 'front',
    ['pubococcygeus', 'puborectalis', 'iliococcygeus', 'coccygeus', 'external anal sphincter'], ['transversus abdominis']),
  E('chin-tuck', 'core', true, ['收下巴（深層頸屈肌訓練）', 'Chin tuck (deep neck flexors)'], ['把下巴往後收、做出雙下巴，練脖子前面深層的肌肉。', 'Draw the chin straight back to make a double chin. This works the deep muscles at the front of the neck.'], 'side',
    ['longus colli', 'longus capitis'], ['rectus capitis anterior'], [], ['nk-flex']),
  E('neck-ext', 'core', true, ['頸後伸等長收縮', 'Isometric neck extension'], ['手放在後腦勺，頭往後頂手但不動，練脖子後面。', 'Hand behind the head, press the head back into the hand without moving to work the back of the neck.'], 'back',
    ['splenius capitis', 'semispinalis capitis', 'splenius cervicis', 'semispinalis cervicis'], ['descending part of trapezius', 'longissimus capitis', 'rectus capitis posterior', 'obliquus capitis'], [], ['nk-ext']),
  E('neck-side', 'core', false, ['頸側彎等長收縮', 'Isometric neck side-bend'], ['手放在頭側，頭往旁邊頂手但不動，練脖子側邊。', 'Hand on the side of the head, press sideways into the hand without moving to work the side of the neck.'], 'front',
    ['scalenus', 'sternocleidomastoid'], ['levator scapulae', 'splenius capitis', 'descending part of trapezius'], [], ['nk-side']),
);

// How each training exercise moves. Steps are listed far end of the limb
// first (ankle before knee before hip, elbow before shoulder), the trunk
// last; `on` says which side a step is for ('first' = the side being
// trained, 'other', 'both'). `pose` lays the body down, `plant` keeps a
// hand or foot on the floor or bar. `iso: true` marks holds where nothing
// should move: the working muscles pulse instead. `still` names a joint
// the model cannot move yet (shoulder blade, fingers, toes, forearm turn),
// so that exercise also pulses.
const A = (joint, axis, from, to, on) => ({ joint, axis, from, to, ...(on ? { on } : {}) });
const ANIM = {
  bss: { plant: { limb: 'leg', on: 'first' }, limbsFree: true, steps: [
    A('ankle', 'flex', 0, 20, 'first'), A('knee', 'flex', 0, 95, 'first'), A('hip', 'flex', 0, 85, 'first'),
    A('knee', 'flex', 75, 105, 'other'), A('hip', 'flex', -20, -5, 'other')] },
  ohp: { steps: [A('elbow', 'flex', 115, 10, 'first'), A('shoulder', 'abd', 80, 165, 'first')] },
  sldl: { plant: { limb: 'leg', on: 'first' }, limbsFree: true, steps: [
    A('knee', 'flex', 0, 15, 'first'), A('hip', 'flex', 0, 80, 'first'), A('shoulder', 'flex', 0, 65, 'both')] },
  bench: { pose: 'supine', steps: [A('elbow', 'flex', 100, 0, 'first'), A('shoulder', 'flex', 30, 90, 'first')] },
  row: { limbsFree: true, steps: [
    A('elbow', 'flex', 0, 95, 'first'), A('shoulder', 'flex', 70, -10, 'first'), A('shoulder', 'flex', 70, 70, 'other'),
    A('knee', 'flex', 15, 15, 'both'), A('trunk', 'flex', 70, 70)] },
  squat: { plant: { limb: 'leg', on: 'first' }, steps: [
    A('ankle', 'flex', 0, 25), A('knee', 'flex', 0, 110), A('hip', 'flex', 0, 97), A('shoulder', 'flex', 0, 80)] },
  deadlift: { plant: { limb: 'leg', on: 'first' }, steps: [
    A('ankle', 'flex', 0, 12), A('knee', 'flex', 0, 30), A('hip', 'flex', 0, 85), A('shoulder', 'flex', 0, 67)] },
  bridge: { plant: { limb: 'leg', on: 'first' }, steps: [A('knee', 'flex', 135, 110), A('hip', 'flex', 45, 0)] },
  'hip-abd': { pose: 'side', steps: [A('hip', 'abd', 0, 40, 'first')] },
  clamshell: { pose: 'side', limbsFree: true, steps: [
    A('knee', 'flex', 90, 90, 'both'), A('hip', 'rot', 0, 40, 'first'), A('hip', 'flex', 45, 45, 'both')] },
  adductor: { pose: 'supine', steps: [A('knee', 'flex', 90, 90), A('hip', 'abd', 18, 0), A('hip', 'flex', 50, 50)] },
  'leg-ext': { view: 'side', steps: [A('knee', 'flex', 90, 5), A('hip', 'flex', 90, 90)] },
  'leg-curl': { pose: 'prone', steps: [A('knee', 'flex', 0, 110)] },
  'calf-raise': { view: 'side', plant: { limb: 'leg', on: 'first', at: 'toe' }, steps: [A('ankle', 'flex', 0, -35)] },
  'toe-raise': { view: 'side', steps: [A('ankle', 'flex', 0, 22)] },
  'knee-raise': { view: 'side', steps: [A('knee', 'flex', 0, 90), A('hip', 'flex', 0, 95), A('shoulder', 'flex', 170, 170)] },
  eversion: { iso: true, still: 'foot', steps: [] },
  'short-foot': { iso: true, steps: [] },
  'push-up': { pose: 'prone', plant: { limb: 'arm', on: 'first', at: 'wrist' }, steps: [
    A('elbow', 'flex', 0, 95), A('shoulder', 'flex', 90, 35)] },
  'pull-up': { plant: { limb: 'arm', on: 'first', at: 'wrist' }, steps: [A('elbow', 'flex', 5, 120), A('shoulder', 'abd', 165, 70)] },
  'lateral-raise': { steps: [A('elbow', 'flex', 10, 10), A('shoulder', 'abd', 5, 90)] },
  'reverse-fly': { limbsFree: true, steps: [
    A('elbow', 'flex', 15, 15, 'both'), A('shoulder', 'abd', 0, 75, 'both'), A('shoulder', 'flex', 70, 70, 'both'),
    A('knee', 'flex', 15, 15, 'both'), A('trunk', 'flex', 70, 70)] },
  'ext-rot': { steps: [A('elbow', 'flex', 90, 90), A('shoulder', 'rot', -20, 60)] },
  'int-rot': { steps: [A('elbow', 'flex', 90, 90), A('shoulder', 'rot', 30, -65)] },
  shrug: { iso: true, still: 'scapula', steps: [] },
  'push-up-plus': { pose: 'prone', iso: true, still: 'scapula', steps: [A('shoulder', 'flex', 90, 90)] },
  'prone-y': { pose: 'prone', steps: [A('elbow', 'flex', 5, 5), A('shoulder', 'flex', 140, 175)] },
  curl: { view: 'side', steps: [A('elbow', 'flex', 0, 135)] },
  'triceps-ext': { view: 'side', steps: [A('elbow', 'flex', 130, 5), A('shoulder', 'flex', 170, 170)] },
  'wrist-curl': { view: 'side', steps: [A('wrist', 'flex', -40, 60), A('elbow', 'flex', 90, 90)] },
  'rev-wrist-curl': { view: 'side', steps: [A('wrist', 'flex', 40, -55), A('elbow', 'flex', 90, 90)] },
  grip: { iso: true, still: 'fingers', steps: [A('elbow', 'flex', 90, 90)] },
  'pro-sup': { iso: true, still: 'forearm', steps: [A('elbow', 'flex', 90, 90)] },
  'finger-band': { iso: true, still: 'fingers', steps: [A('elbow', 'flex', 90, 90)] },
  'towel-curl': { iso: true, still: 'toes', steps: [] },
  crunch: { pose: 'supine', limbsFree: true, steps: [
    A('knee', 'flex', 90, 90, 'both'), A('hip', 'flex', 45, 45, 'both'), A('trunk', 'flex', 0, 35)] },
  plank: { pose: 'prone', iso: true, steps: [A('elbow', 'flex', 90, 90), A('shoulder', 'flex', 90, 90)] },
  'side-plank': { pose: 'side-down', iso: true, limbsFree: true, steps: [
    A('elbow', 'flex', 90, 90, 'first'), A('shoulder', 'abd', 90, 90, 'first')] },
  twist: { limbsFree: true, steps: [
    A('elbow', 'flex', 30, 30, 'both'), A('shoulder', 'flex', 80, 80, 'both'), A('trunk', 'rot', -35, 35)] },
  'bird-dog': { pose: 'prone', limbsFree: true, steps: [
    A('shoulder', 'flex', 90, 175, 'first'), A('shoulder', 'flex', 90, 90, 'other'),
    A('knee', 'flex', 90, 90, 'first'), A('hip', 'flex', 90, 90, 'first'),
    A('knee', 'flex', 90, 0, 'other'), A('hip', 'flex', 90, -5, 'other')] },
  'back-ext': { pose: 'prone', steps: [A('trunk', 'flex', 0, -25)] },
  breathing: { iso: true, steps: [] },
  kegel: { iso: true, steps: [] },
  'chin-tuck': { steps: [A('neck', 'flex', 0, 12)] },
  'neck-ext': { iso: true, steps: [] },
  'neck-side': { iso: true, steps: [] },
};
// Exercises for the small muscles that the list above did not cover
// (face, jaw, swallowing, ribs, hand and foot).
EXERCISES.push(
  E('facial', 'face', true, ['臉部表情運動（顏面神經麻痺復健）', 'Facial expression exercises (facial palsy rehab)'],
    ['對著鏡子，慢慢做抬眉、皺眉、閉眼、微笑、嘟嘴、鼓臉頰，兩邊要一樣。', 'In front of a mirror, slowly raise the eyebrows, frown, close the eyes, smile, pucker and puff the cheeks, keeping both sides even.'], 'front',
    ['frontalis', 'orbicularis oculi', 'zygomaticus major', 'orbicularis oris'],
    ['corrugator supercilii', 'procerus', 'nasalis', 'zygomaticus minor', 'levator labii superioris', 'levator anguli oris', 'risorius', 'buccinator', 'depressor anguli oris', 'depressor labii inferioris', 'mentalis', 'platysma', 'depressor septi nasi', 'occipitalis', 'temporoparietalis'],
    [], []),
  E('jaw-open', 'face', true, ['控制張口運動（顳顎關節）', 'Controlled jaw opening (TMJ exercise)'],
    ['舌頭輕貼上顎，慢慢把嘴巴直直張開再闔上，下巴不要歪向一邊。', 'With the tongue resting on the roof of the mouth, slowly open and close the mouth in a straight line without the jaw drifting sideways.'], 'side',
    ['head of lateral pterygoid', 'anterior belly of digastric', 'geniohyoid', 'mylohyoid'],
    ['part of masseter', 'temporalis', 'medial pterygoid', 'posterior belly of digastric', 'stylohyoid'],
    [], []),
  E('shaker', 'face', true, ['抬頭運動（Shaker 吞嚥訓練）', 'Head lift (Shaker exercise for swallowing)'],
    ['躺平，只把頭抬起來看腳尖，肩膀不離開床，練吞嚥時把喉嚨往上拉的肌肉。', 'Lying flat, lift only your head to look at your toes, shoulders down, to train the muscles that lift the throat when you swallow.'], 'side',
    ['mylohyoid', 'geniohyoid', 'anterior belly of digastric', 'thyrohyoid'],
    ['longus colli', 'longus capitis', 'sternocleidomastoid', 'sternohyoid', 'sternothyroid', 'omohyoid', 'rectus capitis anterior'],
    ['rectus abdominis'], ['nk-flex']),
  E('rib-breath', 'core', true, ['胸廓擴張呼吸', 'Thoracic expansion breathing'],
    ['雙手放在下面的肋骨上，用鼻子吸氣把肋骨往兩邊撐開，再慢慢吐氣。', 'With your hands on your lower ribs, breathe in through the nose and widen the ribs into your hands, then breathe out slowly.'], 'front',
    ['external intercostal', 'levatores costarum'],
    ['internal intercostal', 'innermost intercostal', 'transversus thoracis', 'serratus posterior superior', 'serratus posterior inferior', 'scalenus', '^diaphragm$'],
    [], []),
  E('toe-spread', 'lower', true, ['腳趾張開（腳趾瑜伽）', 'Toe spread and toe yoga'],
    ['把腳趾一根一根張開；再試著只抬大拇趾、其他腳趾踩著不動，然後反過來。', 'Spread your toes apart; then lift only the big toe while the others stay down, and then the other way round.'], 'side',
    ['dorsal interossei of foot', 'abductor hallucis', 'abductor digiti minimi of foot'],
    ['extensor digitorum brevis', 'extensor hallucis brevis', 'plantar interosseous of foot', 'flexor digiti minimi brevis of foot', 'opponens digiti minimi of foot', 'head of adductor hallucis', 'extensor hallucis longus'],
    [], []),
  E('scap-depress', 'upper', true, ['肩胛下壓（坐姿撐起）', 'Scapular depression (seated press-up)'],
    ['坐著雙手撐在身體兩旁，手臂打直往下推，讓肩膀離耳朵遠一點。', 'Sitting with your hands beside your hips and arms straight, push down so your shoulders move away from your ears.'], 'back',
    ['ascending part of trapezius', 'pectoralis minor', 'latissimus dorsi'],
    ['subclavius', 'abdominal part of pectoralis major', 'serratus anterior'],
    ['triceps brachii', 'infraspinatus', 'subscapularis'], []),
  E('thumb', 'upper', true, ['拇指對指與外展', 'Thumb opposition and abduction'],
    ['用大拇指的指尖去碰每一根手指的指尖，圍成一個「O」；再套橡皮筋把大拇指往外推開。', 'Touch the tip of your thumb to each fingertip to make an "O"; then put a rubber band around the hand and push the thumb away from the palm.'], 'front',
    ['opponens pollicis', 'abductor pollicis brevis', 'flexor pollicis brevis'],
    ['abductor pollicis longus', 'extensor pollicis brevis', 'extensor pollicis longus', 'opponens digiti minimi of hand', 'abductor digiti minimi of hand', 'flexor digiti minimi brevis of hand'],
    [], []),
);
// Small spinal muscles that steady each segment work in the deep-core holds.
for (const ex of EXERCISES) {
  if (ex.id === 'bird-dog') ex.stab.push('interspinales', 'intertransversari');
  if (ex.id === 'neck-ext') ex.assist.push('longissimus cervicis', 'spinalis cervicis');
  if (ex.id === 'neck-side') ex.assist.push('rectus capitis lateralis', 'cervical intertransversarii');
}
Object.assign(ANIM, {
  facial: { iso: true, steps: [] },
  'jaw-open': { iso: true, steps: [] },
  shaker: { pose: 'supine', steps: [A('neck', 'flex', 0, 35)] },
  'rib-breath': { iso: true, steps: [] },
  'toe-spread': { iso: true, still: 'toes', steps: [] },
  thumb: { iso: true, still: 'fingers', steps: [A('elbow', 'flex', 90, 90)] },
  'scap-depress': { iso: true, still: 'scapula', steps: [] },
});
for (const ex of EXERCISES) ex.anim = ANIM[ex.id] || null;

// Stretches. `targets` are regular expressions on the English muscle name;
// the how-to text and videos live in data/stretches.json (built from
// data/src/stretches/*.json by tools/02-build-data.mjs).
const ST = (id, zh, en, targets) => ({ id, name: [zh, en], targets });
export const STRETCHES = [
  ST('upper-trap', '上斜方肌伸展', 'Upper trapezius stretch', ['descending part of trapezius']),
  ST('levator', '提肩胛肌伸展', 'Levator scapulae stretch', ['levator scapulae']),
  ST('scalene', '斜角肌伸展', 'Scalene stretch', ['scalenus']),
  ST('scm', '胸鎖乳突肌伸展', 'Sternocleidomastoid stretch', ['sternocleidomastoid']),
  ST('suboccipital', '枕下肌伸展（收下巴點頭）', 'Suboccipital stretch (chin-tuck nod)', ['rectus capitis posterior', 'obliquus capitis']),
  ST('neck-ext', '頸後肌伸展（低頭）', 'Neck extensor stretch (chin to chest)', ['splenius', 'semispinalis capitis', 'semispinalis cervicis']),
  ST('pec-major', '門框胸大肌伸展', 'Doorway pectoralis major stretch', ['pectoralis major']),
  ST('pec-minor', '胸小肌伸展', 'Pectoralis minor stretch', ['pectoralis minor']),
  ST('lat', '背闊肌伸展', 'Latissimus dorsi stretch', ['latissimus dorsi', 'teres major']),
  ST('sleeper', '睡姿伸展（肩後側）', 'Sleeper stretch (back of the shoulder)', ['infraspinatus', 'teres minor']),
  ST('cross-body', '手臂橫過胸前伸展', 'Cross-body shoulder stretch', ['spinal part of deltoid', 'infraspinatus', 'teres minor']),
  ST('subscap', '肩內旋肌伸展（門框外旋）', 'Shoulder internal rotator stretch', ['subscapularis']),
  ST('rhomboid', '上背伸展（抱樹式）', 'Upper back stretch (hug a tree)', ['rhomboid', 'transverse part of trapezius']),
  ST('biceps', '肱二頭肌伸展', 'Biceps stretch', ['biceps brachii', '^brachialis$']),
  ST('triceps', '肱三頭肌伸展（過頭）', 'Overhead triceps stretch', ['triceps brachii']),
  ST('wrist-flex', '前臂屈肌伸展', 'Wrist flexor stretch', ['flexor carpi', 'palmaris longus', 'flexor digitorum (superficialis|profundus)', 'pronator teres']),
  ST('wrist-ext', '前臂伸肌伸展', 'Wrist extensor stretch', ['extensor carpi', '^extensor digitorum$', 'brachioradialis']),
  ST('lower-back', '下背伸展（抱膝／嬰兒式）', "Lower back stretch (knees to chest / child's pose)", ['iliocostalis', 'longissimus thoracis', 'multifidus']),
  ST('ql', '腰方肌與側腹伸展（站姿側彎）', 'Quadratus lumborum and side stretch', ['quadratus lumborum', 'external oblique', 'internal oblique']),
  ST('open-book', '胸椎旋轉伸展（開書式）', 'Thoracic rotation stretch (open book)', ['rotator', 'external oblique', 'internal oblique']),
  ST('abs', '腹肌伸展（眼鏡蛇式）', 'Abdominal stretch (cobra)', ['rectus abdominis']),
  ST('hip-flexor', '跪姿髖屈肌伸展', 'Kneeling hip flexor stretch', ['^iliacus$', 'psoas major', 'rectus femoris']),
  ST('quad', '站姿股四頭肌伸展', 'Standing quadriceps stretch', ['rectus femoris', 'vastus']),
  ST('hamstring', '膕旁肌伸展', 'Hamstring stretch', ['biceps femoris', 'semitendinosus', 'semimembranosus']),
  ST('adductor', '大腿內側伸展（蝴蝶式／側弓步）', 'Adductor stretch (butterfly / side lunge)', ['^adductor (longus|brevis|magnus)$', 'gracilis', 'pectineus']),
  ST('glute', '臀大肌伸展（抱膝到對側肩）', 'Gluteus maximus stretch (knee to opposite shoulder)', ['gluteus maximus']),
  ST('piriformis', '梨狀肌伸展（4 字形）', 'Piriformis stretch (figure 4)', ['piriformis', 'obturator internus', 'gemellus', 'quadratus femoris']),
  ST('lateral-hip', '臀中肌與闊筋膜張肌伸展', 'Gluteus medius and TFL stretch', ['gluteus medius', 'gluteus minimus', 'tensor fasciae latae', 'iliotibial tract']),
  ST('calf', '小腿伸展（膝蓋伸直）', 'Calf stretch (straight knee)', ['gastrocnemius', 'plantaris']),
  ST('soleus', '比目魚肌伸展（膝蓋微彎）', 'Soleus stretch (bent knee)', ['soleus']),
  ST('shin', '脛前肌伸展', 'Shin (tibialis anterior) stretch', ['tibialis anterior', 'extensor digitorum longus', 'extensor hallucis longus']),
  ST('foot', '足底伸展', 'Plantar (sole of the foot) stretch', ['flexor digitorum brevis', 'abductor hallucis', 'flexor hallucis brevis']),
];

// Palpation tours: the bony landmarks of one area, one after another.
// Each item is [bone key, optional regex on the landmark's English name].
export const TOURS = [
  { id: 'shoulder', name: ['肩膀', 'Shoulder'], items: [['clavicle'], ['scapula', 'acromion|coracoid|spine'], ['humerus', 'tubercle|groove']] },
  { id: 'elbow', name: ['手肘', 'Elbow'], items: [['humerus', 'epicondyle'], ['ulna', 'olecranon|posterior border'], ['radius', 'head of radius|tuberosity']] },
  { id: 'hand', name: ['手腕與手', 'Wrist and hand'], items: [['radius', 'styloid|Lister'], ['ulna', 'styloid|head of ulna'], ['scaphoid'], ['lunate'], ['triquetral'], ['pisiform'], ['trapezium'], ['capitate'], ['hamate'], ['first metacarpal bone'], ['fifth metacarpal bone']] },
  { id: 'hip', name: ['骨盆與髖', 'Pelvis and hip'], items: [['hip bone'], ['sacrum'], ['femur', 'greater trochanter']] },
  { id: 'knee', name: ['膝蓋', 'Knee'], items: [['femur', 'epicondyle|condyle'], ['patella'], ['tibia', 'Gerdy|medial tibial condyle|pes anserinus|tibial tuberosity'], ['fibula', 'head of fibula']] },
  { id: 'foot', name: ['腳踝與足', 'Ankle and foot'], items: [['tibia', 'medial malleolus'], ['fibula', 'lateral malleolus'], ['talus'], ['calcaneus'], ['navicular bone of foot'], ['cuboid bone'], ['medial cuneiform bone'], ['first metatarsal bone'], ['fifth metatarsal bone']] },
  { id: 'spine', name: ['脊椎', 'Spine'], items: [['seventh cervical vertebra'], ['first thoracic vertebra'], ['third thoracic vertebra'], ['seventh thoracic vertebra'], ['twelfth thoracic vertebra'], ['fourth lumbar vertebra'], ['fifth lumbar vertebra'], ['sacrum', 'median sacral crest|hiatus']] },
  { id: 'head', name: ['頭頸', 'Head and neck'], items: [['occipital bone'], ['temporal bone'], ['atlas'], ['axis'], ['mandible'], ['hyoid bone'], ['zygomatic bone'], ['frontal bone'], ['maxilla']] },
  // In walking order: front of the pelvic outlet to the back.
  { id: 'pelvicfloor', name: ['骨盆底的骨架', 'Pelvic floor frame'], items: [['hip bone', 'symphysis'], ['hip bone', 'pubic tubercle'], ['hip bone', 'ischial tuberosity'], ['sacrum', 'inferior lateral angle'], ['sacrum', 'hiatus']] },
  // The jaw joint and the chewing muscles' bony anchors, from the joint forward and down.
  { id: 'jaw', name: ['下巴關節', 'Jaw joint'], items: [['mandible', 'condylar'], ['temporal bone', 'zygomatic process'], ['zygomatic bone', 'temporal process'], ['mandible', 'coronoid'], ['temporal bone', 'temporal fossa'], ['mandible', 'ramus'], ['mandible', 'angle']] },
  { id: 'chest', name: ['胸廓', 'Chest'], items: [['manubrium'], ['body of sternum'], ['xiphoid process'], ['first rib'], ['second rib'], ['eleventh rib'], ['twelfth rib']] },
];

// Muscle palpation tours (Regions panel): one muscle after another, lit on the
// model, with the "how to feel it" sentence (text field "p"). Each item is
// [Chinese name, English name, model keys of its parts]. `short` labels the
// buttons under the "Muscle palpation tours" heading.
export const MUSCLE_TOURS = [
  { id: 'm-shoulder', name: ['肩膀肌肉', 'Shoulder muscles'], short: ['肩膀', 'Shoulder'], items: [
    ['三角肌', 'Deltoid', ['clavicular part of deltoid', 'acromial part of deltoid', 'spinal part of deltoid']],
    ['上斜方肌', 'Upper trapezius', ['descending part of trapezius']],
    ['棘上肌', 'Supraspinatus', ['supraspinatus']],
    ['棘下肌和小圓肌', 'Infraspinatus and teres minor', ['infraspinatus muscle', 'teres minor']],
    ['大圓肌', 'Teres major', ['teres major']],
    ['闊背肌', 'Latissimus dorsi', ['latissimus dorsi']],
    ['胸大肌', 'Pectoralis major', ['clavicular part of pectoralis major', 'sternocostal part of pectoralis major', 'abdominal part of pectoralis major']],
    ['前鋸肌', 'Serratus anterior', ['serratus anterior']],
  ] },
  { id: 'm-arm', name: ['手臂肌肉', 'Arm muscles'], short: ['手臂', 'Arm'], items: [
    ['肱二頭肌', 'Biceps brachii', ['long head of biceps brachii', 'short head of biceps brachii']],
    ['肱肌', 'Brachialis', ['brachialis']],
    ['肱三頭肌', 'Triceps brachii', ['long head of triceps brachii', 'lateral head of triceps brachii', 'medial head of triceps brachii']],
    ['肱橈肌', 'Brachioradialis', ['brachioradialis']],
    ['旋前圓肌', 'Pronator teres', ['humeral head of pronator teres', 'ulnar head of pronator teres']],
    ['橈側屈腕肌', 'Flexor carpi radialis', ['flexor carpi radialis']],
    ['掌長肌', 'Palmaris longus', ['palmaris longus']],
    ['尺側屈腕肌', 'Flexor carpi ulnaris', ['humeral head of flexor carpi ulnaris', 'ulnar head of flexor carpi ulnaris']],
    ['橈側伸腕肌', 'Wrist extensors (radial)', ['extensor carpi radialis longus', 'extensor carpi radialis brevis']],
    ['伸指肌', 'Extensor digitorum', ['extensor digitorum']],
    ['大魚際', 'Thenar muscles', ['abductor pollicis brevis', 'opponens pollicis']],
  ] },
  { id: 'm-hip', name: ['髖與大腿肌肉', 'Hip and thigh muscles'], short: ['髖與大腿', 'Hip and thigh'], items: [
    ['臀大肌', 'Gluteus maximus', ['gluteus maximus']],
    ['臀中肌', 'Gluteus medius', ['gluteus medius']],
    ['闊筋膜張肌', 'Tensor fasciae latae', ['tensor fasciae latae']],
    ['縫匠肌', 'Sartorius', ['sartorius']],
    ['股四頭肌', 'Quadriceps', ['rectus femoris', 'vastus lateralis', 'vastus medialis']],
    ['內收長肌', 'Adductor longus', ['adductor longus']],
    ['股薄肌', 'Gracilis', ['gracilis']],
    ['腿後肌', 'Hamstrings', ['long head of biceps femoris', 'short head of biceps femoris', 'semitendinosus', 'semimembranosus']],
  ] },
  { id: 'm-leg', name: ['小腿與足肌肉', 'Leg and foot muscles'], short: ['小腿與足', 'Leg and foot'], items: [
    ['腓腸肌', 'Gastrocnemius', ['medial head of gastrocnemius', 'lateral head of gastrocnemius']],
    ['比目魚肌', 'Soleus', ['soleus']],
    ['脛前肌', 'Tibialis anterior', ['tibialis anterior']],
    ['伸趾長肌和伸拇長肌', 'Long toe extensors', ['extensor digitorum longus', 'extensor hallucis longus']],
    ['腓骨長肌和短肌', 'Fibularis longus and brevis', ['fibularis longus', 'fibularis brevis']],
    ['脛後肌和屈拇長肌', 'Tibialis posterior and flexor hallucis longus', ['tibialis posterior', 'flexor hallucis longus']],
    ['外展拇肌', 'Abductor hallucis', ['abductor hallucis']],
    ['伸趾短肌', 'Short toe extensors', ['extensor digitorum brevis', 'extensor hallucis brevis']],
    ['屈趾短肌', 'Flexor digitorum brevis', ['flexor digitorum brevis']],
    ['外展小趾肌', 'Abductor digiti minimi (foot)', ['abductor digiti minimi of foot', 'flexor digiti minimi brevis of foot']],
  ] },
  { id: 'm-hand', name: ['手部肌肉', 'Hand muscles'], short: ['手', 'Hand'], items: [
    ['伸拇長肌和伸拇短肌', 'Thumb extensors', ['extensor pollicis longus', 'extensor pollicis brevis']],
    ['外展拇長肌', 'Abductor pollicis longus', ['abductor pollicis longus']],
    ['大魚際', 'Thenar muscles', ['abductor pollicis brevis', 'opponens pollicis']],
    ['屈拇短肌', 'Flexor pollicis brevis', ['superficial head of flexor pollicis brevis', 'deep head of flexor pollicis brevis']],
    ['內收拇肌', 'Adductor pollicis', ['oblique head of adductor pollicis', 'transverse head of adductor pollicis']],
    ['背側骨間肌', 'Dorsal interossei', ['set of dorsal interossei of hand']],
    ['小魚際', 'Hypothenar muscles', ['abductor digiti minimi of hand', 'flexor digiti minimi brevis of hand']],
    ['屈指淺肌', 'Flexor digitorum superficialis', ['humeroulnar head of flexor digitorum superficialis', 'radial head of flexor digitorum superficialis']],
    ['屈拇長肌', 'Flexor pollicis longus', ['flexor pollicis longus']],
  ] },
  { id: 'm-face', name: ['臉部表情肌', 'Face muscles'], short: ['臉', 'Face'], items: [
    ['額肌', 'Frontalis', ['frontalis']],
    ['皺眉肌', 'Corrugator supercilii', ['corrugator supercilii']],
    ['降眉間肌', 'Procerus', ['procerus']],
    ['眼輪匝肌', 'Orbicularis oculi', ['orbital part of orbicularis oculi', 'palpebral part of orbicularis oculi']],
    ['鼻肌', 'Nasalis', ['nasalis']],
    ['顴大肌', 'Zygomaticus major', ['zygomaticus major']],
    ['笑肌', 'Risorius', ['risorius']],
    ['口輪匝肌', 'Orbicularis oris', ['orbicularis oris']],
    ['頰肌', 'Buccinator', ['buccinator']],
    ['降口角肌', 'Depressor anguli oris', ['depressor anguli oris']],
    ['頦肌', 'Mentalis', ['mentalis']],
    ['頸闊肌', 'Platysma', ['platysma']],
  ] },
  { id: 'm-head', name: ['頭頸肌肉', 'Head and neck muscles'], short: ['頭頸', 'Head and neck'], items: [
    ['嚼肌', 'Masseter', ['superficial part of masseter', 'deep part of masseter']],
    ['顳肌', 'Temporalis', ['temporalis']],
    ['額肌', 'Frontalis', ['frontalis']],
    ['顴大肌', 'Zygomaticus major', ['zygomaticus major']],
    ['胸鎖乳突肌', 'Sternocleidomastoid', ['sternocleidomastoid']],
    ['斜角肌', 'Scalenes', ['scalenus anterior', 'scalenus medius', 'scalenus posterior']],
    ['提肩胛肌', 'Levator scapulae', ['levator scapulae']],
    ['頭夾肌', 'Splenius capitis', ['splenius capitis']],
  ] },
  { id: 'm-trunk', name: ['軀幹肌肉', 'Trunk muscles'], short: ['軀幹', 'Trunk'], items: [
    ['腹直肌', 'Rectus abdominis', ['rectus abdominis']],
    ['腹斜肌', 'Obliques', ['external oblique', 'internal oblique']],
    ['豎脊肌', 'Erector spinae', ['longissimus thoracis', 'iliocostalis lumborum']],
    ['腰方肌', 'Quadratus lumborum', ['quadratus lumborum']],
    ['中下斜方肌和菱形肌', 'Middle and lower trapezius, rhomboids', ['transverse part of trapezius', 'ascending part of trapezius', 'rhomboid major', 'rhomboid minor']],
    ['髂腰肌', 'Iliopsoas', ['psoas major', 'iliacus']],
  ] },
];

// Common conditions people search by name (「網球肘」, "frozen shoulder"). A
// search row lights up the structures usually involved and shows one plain
// sentence about where it is. It says where things are, never what a person
// has: no diagnosis, no treatment. Each entry: id, [zh, en] name, other names
// people type (lower case), [zh, en] sentence, structure keys of the model.
const C = (id, name, alias, where, keys) => ({ id, name, alias, where, keys });
export const CONDITIONS = [
  C('tennis-elbow', ['網球肘', 'Tennis elbow'], ['lateral epicondylitis', 'lateral epicondylalgia', '肱骨外上髁炎', '外上髁炎'],
    ['手肘外側痛。伸手腕的肌肉共用一條肌腱，接在肱骨外上髁；最常出問題的是橈側伸腕短肌。', 'Pain on the outer side of the elbow. The wrist extensors share one tendon on the lateral epicondyle of the humerus; extensor carpi radialis brevis is the one most often involved.'],
    ['extensor carpi radialis brevis', 'extensor carpi radialis longus', 'extensor digitorum', 'humeral head of extensor carpi ulnaris']),
  C('golfers-elbow', ['高爾夫球肘', "Golfer's elbow"], ['golfers elbow', 'medial epicondylitis', 'medial epicondylalgia', '肱骨內上髁炎', '內上髁炎'],
    ['手肘內側痛。彎手腕和把前臂往內轉的肌肉共用一條肌腱，接在肱骨內上髁。', 'Pain on the inner side of the elbow. The wrist flexors and pronator teres share one tendon on the medial epicondyle of the humerus.'],
    ['flexor carpi radialis', 'humeral head of pronator teres', 'palmaris longus', 'humeral head of flexor carpi ulnaris']),
  C('frozen-shoulder', ['五十肩（冰凍肩）', 'Frozen shoulder'], ['五十肩', '冰凍肩', '肩周炎', '沾黏性肩關節囊炎', '沾黏性關節囊炎', 'adhesive capsulitis'],
    ['肩膀又痛又卡，往每個方向都舉不起來。問題在包住肩關節的關節囊和韌帶變厚、變緊。', 'A painful, stiff shoulder that will not move fully in any direction. The capsule and ligaments around the shoulder joint have thickened and tightened.'],
    ['glenohumeral ligaments', 'coracohumeral ligament']),
  C('rotator-cuff', ['旋轉肌袖受傷（肩夾擠）', 'Rotator cuff injury'], ['rotator cuff tear', 'rotator cuff tendinopathy', 'rotator cuff tendinitis', 'torn rotator cuff', 'shoulder impingement', 'impingement', 'subacromial impingement', '旋轉肌撕裂', '旋轉肌袖撕裂', '旋轉肌受傷', '旋轉肌腱炎', '肩夾擠', '夾擠症候群', '肩峰下夾擠'],
    ['手舉到一半時肩膀痛。四條旋轉肌袖的肌腱包住肱骨頭，最常受傷的是從肩峰下面通過的棘上肌。', 'Shoulder pain part-way through lifting the arm. Four rotator cuff tendons wrap the head of the humerus; supraspinatus, which passes under the acromion, is injured most often.'],
    ['supraspinatus', 'infraspinatus muscle', 'teres minor', 'subscapularis']),
  C('biceps-tendon', ['肱二頭肌長頭肌腱炎', 'Biceps tendinopathy'], ['biceps tendinitis', 'biceps tendonitis', 'bicipital tendinitis', '二頭肌肌腱炎', '二頭肌腱炎', '肱二頭肌肌腱炎'],
    ['肩膀前面痛。肱二頭肌長頭的肌腱沿著肱骨前面的溝往上走，進到肩關節裡。', 'Pain at the front of the shoulder. The tendon of the long head of biceps runs up a groove on the front of the humerus and into the shoulder joint.'],
    ['long head of biceps brachii', 'transverse humeral ligament']),
  C('thoracic-outlet', ['胸廓出口症候群', 'Thoracic outlet syndrome'], ['胸廓出口', 'tos'],
    ['手臂和手發麻、沒力，手舉高時更明顯。臂神經叢從前、中斜角肌之間穿出來，再從鎖骨和胸小肌下面通過。', 'Numbness and weakness in the arm and hand, worse with the arm raised. The brachial plexus comes out between the anterior and middle scalenes, then passes under the clavicle and pectoralis minor.'],
    ['brachial plexus', 'scalenus anterior', 'scalenus medius', 'pectoralis minor', 'first rib']),
  C('cubital-tunnel', ['肘隧道症候群', 'Cubital tunnel syndrome'], ['肘隧道', 'cubital tunnel', 'ulnar nerve entrapment'],
    ['小指和無名指發麻。尺神經在手肘內側（敲到會麻的那一點）被壓到。', 'Numbness in the little and ring fingers. The ulnar nerve is squeezed on the inner side of the elbow, at the "funny bone".'],
    ['ulnar nerve']),
  C('carpal-tunnel', ['腕隧道症候群', 'Carpal tunnel syndrome'], ['腕隧道', '滑鼠手', 'carpal tunnel', 'cts'],
    ['大拇指到無名指發麻，晚上更明顯。正中神經在手腕的屈肌支持帶下面被壓到。', 'Numbness from the thumb to the ring finger, worse at night. The median nerve is squeezed under the flexor retinaculum at the wrist.'],
    ['median nerve', 'flexor retinaculum of wrist']),
  C('de-quervain', ['媽媽手', "De Quervain's tenosynovitis"], ['de quervain', 'dequervain', 'de quervains', "de quervain's", 'mommy thumb', '狄奎凡氏症', '狄魁文氏症', '橈骨莖突腱鞘炎'],
    ['手腕靠大拇指那一側痛。外展拇長肌和伸拇短肌的肌腱一起穿過同一個腱鞘，在那裡發炎。', 'Pain on the thumb side of the wrist. The tendons of abductor pollicis longus and extensor pollicis brevis run through one sheath and are irritated there.'],
    ['abductor pollicis longus', 'extensor pollicis brevis']),
  C('tfcc', ['三角纖維軟骨受傷', 'TFCC injury'], ['tfcc', 'tfcc tear', '三角纖維軟骨', '三角纖維軟骨複合體', '三角軟骨'],
    ['手腕靠小指那一側痛，轉門把或用手撐地時明顯。三角纖維軟骨是尺骨末端和腕骨之間的一片軟骨盤。', 'Pain on the little-finger side of the wrist, with turning a door handle or pushing up on the hand. The triangular fibrocartilage is a disc between the end of the ulna and the carpal bones.'],
    ['articular disc of distal radio-ulnar joint']),
  C('trigger-finger', ['板機指', 'Trigger finger'], ['扳機指', '彈弓指', 'stenosing tenosynovitis'],
    ['手指彎下去會卡住，要彈一下才伸得直。彎手指的肌腱在手掌進入腱鞘的地方卡住（這個模型沒有腱鞘的滑車）。', 'A finger that catches when bent and snaps straight. The finger flexor tendons catch where they enter their sheath in the palm (the model has no pulleys).'],
    ['humeroulnar head of flexor digitorum superficialis', 'radial head of flexor digitorum superficialis', 'flexor digitorum profundus']),
  C('stiff-neck', ['落枕', 'Stiff neck (wry neck)'], ['睡落枕', 'wry neck', 'stiff neck', 'acute torticollis', 'crick in the neck'],
    ['一覺醒來脖子轉不動，一轉就痛。常繃緊的是提肩胛肌、上斜方肌和胸鎖乳突肌。', 'Waking with a neck that hurts to turn. Levator scapulae, upper trapezius and sternocleidomastoid are the muscles that usually tighten.'],
    ['levator scapulae', 'descending part of trapezius', 'sternocleidomastoid']),
  C('tmj', ['顳顎關節障礙', 'TMJ disorder'], ['tmd', 'tmj pain', 'tmj dysfunction', '顳顎關節症候群', '顳顎關節痛', '顳顎關節炎'],
    ['張嘴或咬東西時耳朵前面痛，或有喀喀聲。顳顎關節在耳朵前面，裡面有一片關節盤，由咬肌、顳肌和翼肌帶動。', 'Pain or clicking in front of the ear when opening the mouth or chewing. The jaw joint sits in front of the ear, has a disc inside and is moved by masseter, temporalis and the pterygoids.'],
    ['articular disc of temporomandibular joint', 'lateral temporomandibular ligament', 'superficial part of masseter', 'temporalis', 'upper head of lateral pterygoid', 'lower head of lateral pterygoid']),
  C('disc', ['椎間盤突出', 'Herniated disc'], ['椎間盤凸出', '腰椎間盤突出', '椎間盤脫出', 'herniated disk', 'disk herniation', 'slipped disk', 'bulging disk', 'prolapsed disk', 'hivd'],
    ['腰痛，常沿著一條腿往下痛或麻。椎間盤是兩節脊椎骨之間的軟墊；最常出問題的是腰椎最下面兩片（L4–L5、L5–S1）。', 'Back pain, often with pain or numbness down one leg. A disc is the cushion between two vertebrae; the two lowest lumbar discs (L4–L5 and L5–S1) are affected most often.'],
    ['intervertebral disk of fourth lumbar vertebra', 'intervertebral disk of fifth lumbar vertebra']),
  C('sciatica', ['坐骨神經痛', 'Sciatica'], ['sciatic pain', 'sciatic nerve pain'],
    ['從屁股沿著大腿後面往下痛或麻，可以到小腿和腳。這是坐骨神經走的路線；原因常在腰椎的神經根。', 'Pain or numbness from the buttock down the back of the thigh, sometimes to the calf and foot. That is the path of the sciatic nerve; the cause is often at a nerve root in the lumbar spine.'],
    ['sciatic nerve']),
  C('piriformis', ['梨狀肌症候群', 'Piriformis syndrome'], [],
    ['屁股深處痛，久坐更明顯，有時沿大腿後面往下麻。坐骨神經從梨狀肌下面穿出來，在這裡被壓到。', 'Deep buttock pain, worse with long sitting, sometimes with numbness down the back of the thigh. The sciatic nerve comes out under piriformis and is squeezed there.'],
    ['piriformis', 'sciatic nerve']),
  C('gtps', ['大轉子疼痛症候群（髖外側痛）', 'Greater trochanteric pain syndrome'], ['gtps', 'trochanteric bursitis', 'hip bursitis', 'gluteal tendinopathy', '大轉子滑囊炎', '髖外側痛', '臀中肌肌腱病變', '臀中肌肌腱炎'],
    ['髖部外側、大轉子上面痛，側躺壓到更痛。臀中肌和臀小肌的肌腱接在大轉子上（這個模型沒有滑囊）。', 'Pain on the outer side of the hip over the greater trochanter, worse when lying on that side. The tendons of gluteus medius and minimus attach to the greater trochanter (the model has no bursae).'],
    ['gluteus medius', 'gluteus minimus']),
  C('groin-strain', ['鼠蹊拉傷（內收肌拉傷）', 'Groin strain'], ['鼠蹊拉傷', '鼠蹊部拉傷', '內收肌拉傷', '鼠蹊痛', 'adductor strain', 'pulled groin', 'groin pull'],
    ['大腿內側靠近鼠蹊的地方痛。內收肌群從恥骨往下接到股骨；最常拉傷的是內收長肌。', 'Pain on the inner thigh near the groin. The adductors run from the pubis down to the femur; adductor longus is strained most often.'],
    ['adductor longus', 'adductor brevis', 'adductor magnus', 'gracilis', 'pectineus']),
  C('itbs', ['髂脛束症候群', 'Iliotibial band syndrome'], ['it band syndrome', 'itb syndrome', 'itbs', 'iliotibial band friction syndrome', '髂脛束摩擦症候群', '髂脛束發炎'],
    ['膝蓋外側痛，跑步時更明顯。髂脛束從骨盆外側一路往下，經過股骨外上髁，接到脛骨。', 'Pain on the outer side of the knee, worse with running. The iliotibial band runs from the side of the pelvis down past the lateral epicondyle of the femur to the tibia.'],
    ['iliotibial tract', 'tensor fasciae latae']),
  C('pfps', ['髕股疼痛症候群（跑者膝）', 'Patellofemoral pain (runner\'s knee)'], ['跑者膝', '髕股疼痛', '髕骨股骨疼痛症候群', '膝前痛', "runner's knee", 'runners knee', 'patellofemoral pain syndrome', 'pfps', 'anterior knee pain'],
    ['膝蓋前面、髕骨周圍痛，蹲下和下樓梯時明顯。髕骨在股骨前面的溝裡滑動，由股四頭肌拉著。', 'Pain at the front of the knee around the kneecap, with squatting and going down stairs. The patella slides in a groove on the front of the femur, pulled by the quadriceps.'],
    ['patella', 'vastus medialis', 'vastus lateralis', 'rectus femoris']),
  C('jumpers-knee', ['跳躍膝（髕腱炎）', "Jumper's knee"], ['跳躍膝', '髕腱炎', '髕骨肌腱炎', '髕腱病變', 'jumpers knee', 'patellar tendinopathy', 'patellar tendinitis', 'patellar tendonitis'],
    ['髕骨下緣痛，跳躍和落地時明顯。股四頭肌的力量經過髕骨和髕腱傳到脛骨（這個模型沒有髕腱）。', 'Pain at the lower edge of the kneecap, with jumping and landing. The pull of the quadriceps passes through the patella and the patellar tendon to the tibia (the model has no patellar tendon).'],
    ['patella', 'rectus femoris', 'vastus medialis', 'vastus lateralis', 'vastus intermedius']),
  C('acl', ['前十字韌帶受傷', 'ACL injury'], ['acl tear', 'acl rupture', 'torn acl', '前十字韌帶斷裂', '前十字韌帶撕裂', '十字韌帶斷裂', '十字韌帶受傷'],
    ['急停、轉身或落地時膝蓋扭到。前十字韌帶在膝關節裡面，拉住脛骨不讓它往前滑。', 'A twisted knee on a sudden stop, turn or landing. The anterior cruciate ligament sits inside the knee and keeps the tibia from sliding forward.'],
    ['anterior cruciate ligament']),
  C('meniscus', ['半月板受傷', 'Meniscus tear'], ['半月板撕裂', '半月板破裂', '半月板損傷', 'meniscal tear', 'torn meniscus', 'meniscus injury'],
    ['膝蓋關節縫痛，有時會卡住。半月板是股骨和脛骨之間的兩片軟骨墊；內側那片比較常受傷。', 'Pain along the joint line of the knee, sometimes with catching. The menisci are two cartilage pads between the femur and the tibia; the medial one is torn more often.'],
    ['medial meniscus', 'lateral meniscus']),
  C('shin-splints', ['夾脛症（脛骨內側痛）', 'Shin splints'], ['夾脛症', '脛前疼痛', '脛骨內側壓力症候群', 'medial tibial stress syndrome', 'mtss', 'shin splint'],
    ['小腿脛骨內側下半段痛，跑步後明顯。脛後肌、比目魚肌和屈趾長肌附著在那一段脛骨上。', 'Pain along the lower inner edge of the shin bone after running. Tibialis posterior, soleus and flexor digitorum longus attach along that part of the tibia.'],
    ['tibia', 'tibialis posterior', 'soleus', 'flexor digitorum longus']),
  C('achilles', ['阿基里斯腱炎（跟腱炎）', 'Achilles tendinopathy'], ['阿基里斯腱炎', '跟腱炎', '跟腱病變', 'achilles tendinitis', 'achilles tendonitis'],
    ['腳跟後上方痛。腓腸肌和比目魚肌合成跟腱，接在跟骨上。', 'Pain above the back of the heel. Gastrocnemius and soleus join into the Achilles tendon, which attaches to the calcaneus.'],
    ['calcaneal tendon', 'medial head of gastrocnemius', 'lateral head of gastrocnemius', 'soleus']),
  C('ankle-sprain', ['腳踝扭傷', 'Ankle sprain'], ['踝扭傷', '踝關節扭傷', '腳踝翻船', '翻船', '扭到腳', '腳扭到', 'sprained ankle', 'lateral ankle sprain', 'twisted ankle', 'rolled ankle'],
    ['腳往內翻扭到，外踝前下方腫痛。外側有三條韌帶；最常受傷的是前距腓韌帶，其次是跟腓韌帶。', 'The foot rolls inward and the outer ankle swells and hurts. Of the three ligaments on the outer side, the anterior talofibular is injured most often, then the calcaneofibular.'],
    ['anterior talofibular ligament', 'calcaneofibular ligament', 'posterior talofibular ligament']),
  C('plantar-fasciitis', ['足底筋膜炎', 'Plantar fasciitis'], ['plantar fasciopathy', 'plantar heel pain', '足底筋膜發炎'],
    ['腳跟底部痛，早上下床的頭幾步最痛。足底筋膜從跟骨往前連到腳趾根部。', 'Pain under the heel, worst with the first steps in the morning. The plantar fascia runs from the calcaneus forward to the base of the toes.'],
    ['plantar aponeurosis', 'calcaneus']),
  C('flat-foot', ['扁平足', 'Flat foot'], ['足弓塌陷', '平足', 'flatfoot', 'flat feet', 'pes planus', 'fallen arches', 'fallen arch'],
    ['腳內側的足弓塌下來。撐住足弓的主要是脛後肌的肌腱和彈簧韌帶（蹠側跟舟韌帶）。', 'The arch on the inner side of the foot drops. It is held up mainly by the tibialis posterior tendon and the spring (plantar calcaneonavicular) ligament.'],
    ['tibialis posterior', 'plantar calcaneonavicular ligament', 'plantar aponeurosis']),
  C('bunion', ['拇趾外翻', 'Bunion (hallux valgus)'], ['大腳趾外翻', '拇指外翻', '姆趾外翻', '姆指外翻', 'bunion', 'hallux valgus'],
    ['大腳趾往第二趾歪，根部內側凸出來。第一蹠骨往內偏，大腳趾往外偏。', 'The big toe leans toward the second toe and its base sticks out on the inner side. The first metatarsal drifts inward and the big toe outward.'],
    ['first metatarsal bone', 'proximal phalanx of big toe', 'oblique head of adductor hallucis', 'transverse head of adductor hallucis']),
];
// The same conditions grouped by part of the body, for the list in the Groups panel.
export const CONDITION_AREAS = [
  { cat: ['肩膀和上臂', 'Shoulder & upper arm'], ids: ['frozen-shoulder', 'rotator-cuff', 'biceps-tendon', 'thoracic-outlet'] },
  { cat: ['手肘、手腕和手', 'Elbow, wrist & hand'], ids: ['tennis-elbow', 'golfers-elbow', 'cubital-tunnel', 'carpal-tunnel', 'de-quervain', 'tfcc', 'trigger-finger'] },
  { cat: ['頭頸和脊椎', 'Head, neck & spine'], ids: ['stiff-neck', 'tmj', 'disc', 'sciatica'] },
  { cat: ['髖部和大腿', 'Hip & thigh'], ids: ['piriformis', 'gtps', 'groin-strain', 'itbs'] },
  { cat: ['膝蓋', 'Knee'], ids: ['pfps', 'jumpers-knee', 'acl', 'meniscus'] },
  { cat: ['小腿和腳', 'Lower leg & foot'], ids: ['shin-splints', 'achilles', 'ankle-sprain', 'plantar-fasciitis', 'flat-foot', 'bunion'] },
];
