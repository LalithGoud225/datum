/**
 * What the atlas says about each part. Plain language first; numbers only where a source
 * backs them (ids from lib/evidence). Descriptions follow standard textbook anatomy
 * (OpenStax Anatomy and Physiology 2e).
 */
import type { SystemId } from "../lib/types";
import type { SysKey } from "./figure";
import type { Box } from "./Figure";

export type PlateId = "digestion" | "liver" | "heart" | "lungs" | "kidney" | "brain" | "eye";

/** [label, value, evidence id] */
export type Fact = readonly [string, string, string?];

export interface PartInfo {
  name: string;
  /** Label on the drawing, when the name is long. */
  short?: string;
  what: string;
  how: string;
  facts?: Fact[];
  care?: string;
  careSrc?: string[];
  links?: SystemId[];
  plate?: PlateId;
  /** Lab markers that describe this part. */
  markers?: string[];
}

export interface SystemInfo {
  key: SysKey | "all";
  name: string;
  title: string;
  what: string;
  facts: Fact[];
  box: Box;
  /** Parts named on the drawing; their numbers follow this order. */
  parts: string[];
}

const FULL: Box = [-250, -14, 500, 1440];

export const SYSTEMS_A: SystemInfo[] = [
  {
    key: "all",
    name: "Overview",
    title: "The organs at a glance",
    what: "The main organs of the chest and abdomen, packed around the spine and inside the ribs and pelvis. Pick a system above to see it on its own.",
    facts: [
      ["Bones", "206 in an adult", "openstaxSkeleton"],
      ["Neurons in the brain", "about 86 billion", "azevedo2009"],
      ["Blood pumped at rest", "about 5 L a minute", "openstaxCardiac"],
    ],
    box: [-226, -14, 452, 790],
    parts: ["brain", "eye", "thyroid", "trachea", "lungRight", "lungLeft", "heart", "aorta", "diaphragm", "liver", "gallbladder", "stomach", "spleen", "pancreas", "kidneys", "smallIntestine", "colon", "bladder"],
  },
  {
    key: "skeletal",
    name: "Skeleton",
    title: "Skeletal system",
    what: "The frame: bones hold you up, protect the brain, heart and lungs, give muscles something to pull on, store calcium and make blood cells in their marrow.",
    facts: [
      ["Bones", "206: 80 in the skull, spine and ribs, 126 in the limbs", "openstaxSkeleton"],
      ["Hand and wrist", "27 bones each"],
      ["Foot and ankle", "26 bones each"],
    ],
    box: FULL,
    parts: ["skull", "jaw", "clavicle", "scapula", "sternum", "ribs", "humerus", "spine", "radius", "ulna", "pelvis", "sacrum", "handBones", "femur", "patella", "tibia", "fibula", "footBones"],
  },
  {
    key: "muscular",
    name: "Muscles",
    title: "Muscular system",
    what: "Skeletal muscles pull on bones through tendons to move you and hold your posture, and they make most of your body heat. Muscles can only pull, so they work in opposing pairs.",
    facts: [
      ["Longest muscle", "sartorius, across the thigh"],
      ["Strongest tendon", "Achilles, at the heel"],
      ["Grip strength", "tracks overall health in large studies", "leong2015"],
    ],
    box: FULL,
    parts: ["face", "scm", "trapezius", "deltoid", "pectoralis", "serratus", "biceps", "triceps", "latissimus", "rectus", "oblique", "brachioradialis", "flexors", "iliopsoas", "tfl", "sartorius", "adductors", "quadriceps", "tibialis", "fibularis", "calf"],
  },
  {
    key: "nervous",
    name: "Nerves",
    title: "Nervous system",
    what: "The brain and spinal cord make up the central nervous system; nerves branch from them to every muscle, organ and patch of skin, carrying signals both ways in milliseconds.",
    facts: [
      ["Neurons in the brain", "about 86 billion", "azevedo2009"],
      ["Spinal nerves", "31 pairs"],
    ],
    box: FULL,
    parts: ["brain", "eye", "spinalCord", "brachialPlexus", "phrenic", "vagus", "spinalNerves", "radial", "median", "ulnar", "femoralNerve", "obturator", "sciatic"],
  },
  {
    key: "endocrine",
    name: "Glands",
    title: "Endocrine system",
    what: "Glands that release hormones into the blood. Hormones act slowly compared with nerves but last longer, and they set your energy use, growth, stress response, sleep timing and reproduction.",
    facts: [["Master gland", "the pituitary, under the brain"]],
    box: [-170, 50, 340, 760],
    parts: ["pineal", "hypothalamus", "pituitary", "thyroid", "parathyroid", "thymus", "adrenal", "pancreas", "ovaries", "testes"],
  },
  {
    key: "cardiovascular",
    name: "Heart and vessels",
    title: "Cardiovascular system",
    what: "The heart pumps blood through arteries to every tissue; capillaries swap oxygen, fuel and waste; veins bring the blood back. Arteries are drawn solid here, veins hollow.",
    facts: [
      ["Blood pumped at rest", "about 5 L a minute", "openstaxCardiac"],
      ["Heart weight", "about 250–350 g", "openstaxHeart"],
    ],
    box: FULL,
    parts: ["carotid", "jugular", "venaCava", "aorta", "pulmonary", "heart", "armArteries", "armVeins", "portalVein", "abdominalArteries", "legArteries", "legVeins"],
  },
  {
    key: "lymphatic",
    name: "Lymph",
    title: "Lymphatic and immune system",
    what: "A one-way drainage network: it collects the fluid that leaks out of capillaries, filters it through lymph nodes and returns it to the blood, and it hosts much of the immune system.",
    facts: [["Main duct", "the thoracic duct, emptying at the base of the neck"]],
    box: FULL,
    parts: ["tonsils", "thymus", "lymphNodes", "thoracicDuct", "spleen", "abdominalNodes", "appendix"],
  },
  {
    key: "respiratory",
    name: "Breathing",
    title: "Respiratory system",
    what: "Moves air in and out so blood can pick up oxygen and get rid of carbon dioxide. The airways warm, clean and moisten the air; the work happens in millions of tiny air sacs.",
    facts: [["Air sacs (alveoli)", "about 480 million", "ochs2004"]],
    box: [-170, 70, 340, 420],
    parts: ["nose", "pharynx", "larynx", "trachea", "bronchialTree", "lungRight", "lungLeft", "pulmonary", "diaphragm"],
  },
  {
    key: "digestive",
    name: "Digestion",
    title: "Digestive system",
    what: "A tube from mouth to anus plus three helpers, the liver, gallbladder and pancreas. It breaks food into molecules small enough to cross into the blood and lymph, and returns most of the water it uses.",
    facts: [
      ["Mouth to anus", "10–73 hours", "lee2014"],
      ["Inner surface", "about 32 m²", "helander2014"],
      ["Fluid handled a day", "about 8–9 L", "kiela2016"],
    ],
    box: [-180, 100, 360, 680],
    parts: ["mouth", "salivary", "pharynx", "esophagus", "liver", "stomach", "gallbladder", "bileDucts", "portalVein", "pancreas", "duodenum", "smallIntestine", "colon", "appendix", "rectum"],
  },
  {
    key: "urinary",
    name: "Kidneys",
    title: "Urinary system",
    what: "The kidneys filter the blood, keep water, salts and acid in balance, and send waste to the bladder as urine. They also make hormones for blood pressure and red blood cells.",
    facts: [["Fluid filtered", "about 180 L a day, 99% returned", "openstaxUrine"]],
    box: [-150, 390, 300, 340],
    parts: ["adrenal", "kidneys", "ureters", "bladder", "urethra"],
  },
  {
    key: "reproductive",
    name: "Reproduction",
    title: "Reproductive system",
    what: "The organs that make eggs or sperm and the sex hormones, and, in females, carry a pregnancy. Switch between the female and male drawings below the figure.",
    facts: [],
    box: [-130, 586, 260, 216],
    parts: ["ovaries", "tubes", "uterus", "vagina", "vasDeferens", "seminalVesicles", "prostate", "testes"],
  },
  {
    key: "integumentary",
    name: "Skin",
    title: "Integumentary system",
    what: "Skin, hair and nails: the body's outer layer. It keeps water in and germs out, senses touch, heat and pain, controls temperature by sweating, and makes vitamin D in sunlight.",
    facts: [["Body surface area", "√(height cm × weight kg ÷ 3600) m²", "mosteller1987"]],
    box: FULL,
    parts: ["skin", "nails"],
  },
];

export const SYSTEM_BY_KEY = new Map(SYSTEMS_A.map((s) => [s.key, s]));

export const PARTS: Record<string, PartInfo> = {
  /* ── skeletal ── */
  skull: {
    name: "Skull",
    what: "Protects the brain and holds the eyes, ears, nose and teeth.",
    how: "The cranium is made of curved plates that join along wavy seams called sutures, which close after childhood. The face bones hold the sinuses, eye sockets and upper teeth.",
    facts: [["Bones", "22: 8 around the brain, 14 in the face", "openstaxAP"]],
  },
  jaw: {
    name: "Jaw and teeth",
    short: "Jaw (mandible)",
    what: "The lower jaw, the only skull bone that moves, carries the lower teeth.",
    how: "It hinges and glides at the joint just in front of each ear. Strong chewing muscles close it; the tongue and cheeks steer food between the teeth.",
    facts: [["Adult teeth", "32, including 4 wisdom teeth", "openstaxAP"]],
    plate: "digestion",
  },
  spine: {
    name: "Spine",
    short: "Spine",
    what: "A stack of vertebrae that holds you upright, lets you bend and twist, and shields the spinal cord.",
    how: "Seven neck, twelve chest and five lower-back vertebrae sit on discs that absorb shock. Four gentle curves spread the load so the column works like a spring.",
    facts: [["Movable vertebrae", "7 neck, 12 chest, 5 lower back", "openstaxAP"]],
    care: "Strength training keeps the muscles that support the spine strong; aim for two days a week.",
    careSrc: ["who2020"],
    links: ["movement"],
  },
  sacrum: {
    name: "Sacrum and tailbone",
    short: "Sacrum",
    what: "Fused vertebrae that wedge the spine into the pelvis, with the small tailbone below.",
    how: "The weight of the upper body passes through the sacrum to the hip bones at the sacroiliac joints. Nerves to the legs and pelvic organs leave through its holes.",
  },
  ribs: {
    name: "Ribs",
    what: "Twelve pairs of curved bones that guard the heart and lungs and move with every breath.",
    how: "The top seven pairs join the breastbone through their own cartilage, the next three join the cartilage above, and the last two float free. Muscles between the ribs lift them to widen the chest as you breathe in.",
    facts: [["Pairs", "12: 7 true, 3 false, 2 floating", "openstaxAP"]],
    plate: "lungs",
  },
  sternum: {
    name: "Breastbone (sternum)",
    short: "Breastbone",
    what: "The flat bone at the front of the chest where the upper ribs meet.",
    how: "It has a handle (manubrium), a body and a small tip (xiphoid). The ridge where handle meets body marks the second rib, the landmark clinicians use to count ribs.",
  },
  clavicle: {
    name: "Collarbone (clavicle)",
    short: "Collarbone",
    what: "A strut that holds the shoulder out to the side.",
    how: "It is the only bony link between the arm and the trunk, so falls on an outstretched hand often break it. You can feel it along its whole length.",
  },
  scapula: {
    name: "Shoulder blade (scapula)",
    short: "Shoulder blade",
    what: "A flat triangle of bone on the back of the ribs that carries the shoulder socket.",
    how: "It glides over the ribs so the arm can reach overhead. The four rotator cuff muscles start on it and hold the head of the arm bone in its shallow socket.",
  },
  humerus: {
    name: "Upper arm bone (humerus)",
    short: "Humerus",
    what: "The bone between shoulder and elbow.",
    how: "Its round head sits in a shallow socket, which makes the shoulder the most mobile joint in the body and the one most often dislocated. The radial nerve spirals around its shaft.",
  },
  radius: {
    name: "Radius",
    what: "The forearm bone on the thumb side.",
    how: "It rolls around the ulna to turn the palm up and down. Its lower end, at the wrist, is the most common place to break a bone in the arm.",
  },
  ulna: {
    name: "Ulna",
    what: "The forearm bone on the little-finger side.",
    how: "Its hook at the back of the elbow, the olecranon, is the point you lean on. Together with the humerus it forms the elbow's hinge.",
  },
  handBones: {
    name: "Hand and wrist",
    short: "Hand bones",
    what: "Small bones that give the hand its precision and grip.",
    how: "Eight carpal bones form the wrist, five metacarpals the palm and fourteen phalanges the fingers. The thumb's saddle joint lets it swing across the palm to meet each finger.",
    facts: [["Bones", "27 per hand and wrist", "openstaxAP"]],
  },
  pelvis: {
    name: "Pelvis (hip bones)",
    short: "Pelvis",
    what: "A bony ring that passes the weight of the upper body to the legs and cradles the bladder, bowel and reproductive organs.",
    how: "Each hip bone forms from three bones (ilium, ischium and pubis) that fuse at the hip socket. The female pelvis is usually wider and rounder, which makes room for childbirth.",
  },
  femur: {
    name: "Thigh bone (femur)",
    short: "Femur",
    what: "The longest and strongest bone in the body.",
    how: "Its ball-shaped head sits deep in the hip socket, a far more stable joint than the shoulder. The shaft angles inward, bringing the knees under the body's centre.",
    care: "Bones respond to load: walking, running, jumping and lifting help keep them strong.",
    links: ["movement"],
  },
  patella: {
    name: "Kneecap (patella)",
    short: "Kneecap",
    what: "A small bone inside the tendon at the front of the knee.",
    how: "It works like a pulley, giving the thigh muscles more leverage to straighten the knee, and glides in a groove at the end of the femur.",
  },
  tibia: {
    name: "Shinbone (tibia)",
    short: "Tibia",
    what: "The main weight-bearing bone of the lower leg.",
    how: "Its front edge lies just under the skin, which is why knocks to the shin hurt so much. Its lower end forms the bump of the inner ankle.",
  },
  fibula: {
    name: "Fibula",
    what: "The thin bone on the outer side of the lower leg.",
    how: "It carries little weight but anchors muscles and forms the bump of the outer ankle.",
  },
  footBones: {
    name: "Foot and ankle",
    short: "Foot bones",
    what: "Bones arranged in arches that spread your weight and spring each step.",
    how: "Seven tarsal bones include the heel bone and the talus, which forms the ankle joint with the tibia and fibula. The arches flatten slightly as you land and recoil as you push off.",
    facts: [["Bones", "26 per foot", "openstaxAP"]],
  },

  /* ── muscular ── */
  face: {
    name: "Muscles of the face",
    short: "Face muscles",
    what: "Thin muscles that move the skin to make expressions, and close the eyes and lips.",
    how: "Unlike most muscles they attach to skin, not only to bone. One nerve on each side, the facial nerve, drives them, so a problem with that nerve shows as a drooping half of the face.",
  },
  scm: {
    name: "Sternocleidomastoid",
    short: "Neck (SCM)",
    what: "The strap muscle on each side of the neck that turns and bends the head.",
    how: "It runs from the breastbone and collarbone to the bone behind the ear. One side turns the face to the opposite side; both together bend the neck forward.",
  },
  trapezius: {
    name: "Trapezius",
    what: "A broad muscle of the upper back and neck that moves and steadies the shoulder blades.",
    how: "Its upper fibres shrug the shoulders; the middle and lower fibres pull the blades together and down. Hours hunched over a screen keep it working, which many people feel as neck and shoulder tension.",
    links: ["movement", "eyes"],
  },
  deltoid: {
    name: "Deltoid",
    what: "The cap of muscle over the shoulder that lifts the arm.",
    how: "Its front, middle and back fibres lift the arm forward, out to the side and back. It is the usual site for vaccinations because it is large and easy to reach.",
  },
  pectoralis: {
    name: "Pectoralis major",
    short: "Pectoralis",
    what: "The fan-shaped chest muscle that pulls the arm across and down in front of the body.",
    how: "It runs from the collarbone, breastbone and ribs to the top of the arm bone. Push-ups and presses train it.",
  },
  serratus: {
    name: "Serratus anterior",
    short: "Serratus",
    what: "A saw-toothed muscle on the side of the ribs that holds the shoulder blade against the chest.",
    how: "It pulls the blade forward and rotates it so you can reach overhead and push. When it is weak the blade lifts off the ribs, a sign called a winged scapula.",
  },
  latissimus: {
    name: "Latissimus dorsi",
    short: "Latissimus",
    what: "The broadest muscle of the back, which pulls the arm down and back.",
    how: "It runs from the lower spine and pelvis to the front of the arm bone. Pull-ups, rowing and swimming depend on it.",
  },
  rectus: {
    name: "Rectus abdominis",
    short: "Abdominals",
    what: "The paired strap muscle down the front of the abdomen that bends the trunk forward.",
    how: "Bands of tendon cross it, which gives the six-pack look on a lean person. It also tightens the belly wall when you cough, push or breathe out hard.",
  },
  oblique: {
    name: "External oblique",
    short: "Obliques",
    what: "The outer flat muscle on the side of the abdomen that twists and bends the trunk.",
    how: "Its fibres run down and forward like hands in front pockets. With the internal oblique and the deep transverse muscle it forms a corset that supports the spine.",
  },
  biceps: {
    name: "Biceps brachii",
    short: "Biceps",
    what: "The front upper-arm muscle that bends the elbow and turns the palm up.",
    how: "Its two heads start on the shoulder blade and join in one tendon on the radius. It is strongest at turning the palm up, as when tightening a screw.",
  },
  triceps: {
    name: "Triceps brachii",
    short: "Triceps",
    what: "The muscle at the back of the upper arm that straightens the elbow.",
    how: "It has three heads and is the only muscle at the back of the arm. It works whenever you push: rising from a chair, push-ups, throwing.",
  },
  brachioradialis: {
    name: "Brachioradialis",
    what: "The forearm muscle that bends the elbow when the thumb points up.",
    how: "It runs from the lower humerus to the radius near the wrist. You can see it bulge when you lift a mug.",
  },
  flexors: {
    name: "Forearm flexors",
    short: "Forearm flexors",
    what: "The muscles on the palm side of the forearm that bend the wrist and fingers and make your grip.",
    how: "Most start from one tendon at the inner elbow and send long tendons through the wrist to the fingers. Grip strength, which they produce, is a simple marker of overall health in large studies.",
    facts: [["Grip and health", "5 kg weaker grip, 16% higher risk of death (observational)", "leong2015"]],
    links: ["movement"],
  },
  tfl: {
    name: "Tensor fasciae latae and IT band",
    short: "TFL and IT band",
    what: "A small hip muscle and the long band of tissue that runs from it down the outside of the thigh.",
    how: "Together they steady the hip and knee when you stand on one leg, walk or run.",
  },
  sartorius: {
    name: "Sartorius",
    what: "The longest muscle in the body, running across the thigh from hip to inner knee.",
    how: "It helps bend, open and turn out the hip and bend the knee: the movement of sitting cross-legged.",
  },
  quadriceps: {
    name: "Quadriceps",
    what: "Four muscles at the front of the thigh that straighten the knee.",
    how: "They meet in one tendon that wraps the kneecap. They do most of the work when you climb stairs, stand up or cycle.",
    care: "Squats, lunges and stairs keep them strong; two strength days a week is the guideline.",
    careSrc: ["who2020"],
    links: ["movement"],
  },
  adductors: {
    name: "Adductors",
    short: "Inner thigh",
    what: "The group on the inside of the thigh that pulls the legs together.",
    how: "They steady the pelvis when you walk and when you change direction. A groin strain is usually a tear in one of them.",
  },
  iliopsoas: {
    name: "Iliopsoas",
    short: "Hip flexor",
    what: "The main hip flexor, which lifts the thigh toward the chest.",
    how: "It runs from the lower spine and the inside of the pelvis to the top of the femur. Long hours of sitting hold it in a shortened position.",
    links: ["movement"],
  },
  tibialis: {
    name: "Tibialis anterior",
    short: "Shin muscle",
    what: "The shin muscle that lifts the front of the foot.",
    how: "It lifts the toes clear of the ground with every step and lowers the foot gently as the heel lands.",
  },
  fibularis: {
    name: "Fibularis muscles",
    short: "Fibularis",
    what: "Muscles on the outside of the lower leg that turn the sole outward and steady the ankle.",
    how: "Their tendons pass behind the outer ankle bone. They guard against rolling the ankle on uneven ground.",
  },
  calf: {
    name: "Calf (gastrocnemius and soleus)",
    short: "Calf",
    what: "The calf muscles that point the foot and push you off the ground.",
    how: "They join in the Achilles tendon, the strongest tendon in the body. Each time they contract they squeeze the deep veins and pump blood back up the leg.",
    links: ["movement"],
  },

  /* ── nervous ── */
  brain: {
    name: "Brain",
    what: "The control centre: it senses, moves, thinks, feels, remembers and keeps you breathing.",
    how: "The two hemispheres of the cerebrum handle thought, senses and voluntary movement; the cerebellum coordinates movement; the brainstem runs breathing and heartbeat. Sleep is when it consolidates what you learned during the day.",
    facts: [["Neurons", "about 86 billion", "azevedo2009"]],
    care: "Seven or more hours of sleep, and spaced practice that tests you, both help memory.",
    careSrc: ["aasm2015", "rasch2013", "dunlosky2013"],
    links: ["learning", "sleep", "mood"],
    plate: "brain",
  },
  spinalCord: {
    name: "Spinal cord",
    what: "The cable of nerve tissue that carries messages between the brain and the body.",
    how: "It runs inside the spine from the base of the skull to about the first or second lumbar vertebra. Below that, nerve roots continue like a horse's tail, which is why a lumbar puncture is done lower down.",
  },
  spinalNerves: {
    name: "Spinal nerves",
    what: "The nerves that leave the spinal cord between the vertebrae, one pair at each level.",
    how: "Each pair carries feeling in and movement commands out for one band of the body, so the pattern of numbness tells a doctor which level is affected.",
    facts: [["Pairs", "31: 8 neck, 12 chest, 5 lower back, 5 sacral, 1 tailbone", "openstaxAP"]],
  },
  eye: {
    name: "Eye",
    what: "The body's camera: it focuses light onto the retina, which turns it into nerve signals.",
    how: "The cornea does most of the focusing and the lens fine-tunes it for near and far. The retina sends signals down the optic nerve; the nerves cross partly behind the eyes, so each half of the brain sees one half of the world.",
    facts: [["Focusing power", "about 60 dioptres, two thirds from the cornea", "eyerounds"]],
    care: "Every 20 minutes of screen work, look 20 feet away for 20 seconds, and have an eye exam every year.",
    careSrc: ["aao2020", "talens2023", "aoa2023"],
    links: ["eyes"],
    plate: "eye",
  },
  brachialPlexus: {
    name: "Brachial plexus",
    what: "The network of nerve roots from the neck that becomes the nerves of the arm.",
    how: "Roots from the lower neck and first chest level merge and regroup above and behind the collarbone, then split into the arm's main nerves in the armpit.",
  },
  median: {
    name: "Median nerve",
    what: "Runs down the middle of the arm to the thumb side of the hand.",
    how: "It passes through the carpal tunnel at the wrist; swelling there can squeeze it and cause tingling in the thumb, index and middle fingers (carpal tunnel syndrome).",
  },
  ulnar: {
    name: "Ulnar nerve",
    what: "Supplies the little-finger side of the hand and most of its small muscles.",
    how: "It runs in a groove just behind the inner elbow. Knock it there and you feel the funny-bone tingle.",
  },
  radial: {
    name: "Radial nerve",
    what: "Powers the muscles that straighten the elbow, wrist and fingers.",
    how: "It spirals around the back of the humerus, so a break in the middle of that bone can injure it and leave the wrist hanging.",
  },
  phrenic: {
    name: "Phrenic nerves",
    what: "The two nerves that drive the diaphragm, and so every breath.",
    how: "They start high in the neck (from the third to fifth cervical levels) and run down beside the heart to the diaphragm. That high start is why injuries lower in the spine usually spare breathing.",
    plate: "lungs",
  },
  vagus: {
    name: "Vagus nerve",
    what: "The long nerve from the brainstem that slows the heart and keeps digestion moving.",
    how: "It wanders from the neck through the chest to the gut, carrying the rest-and-digest side of the autonomic nervous system. Most of its fibres carry information from the organs back up to the brain.",
    links: ["heart", "mood"],
  },
  femoralNerve: {
    name: "Femoral nerve",
    what: "The main nerve to the front of the thigh.",
    how: "It powers the quadriceps that straighten the knee and carries feeling from the front of the thigh. A branch continues down the inner leg to the foot.",
  },
  sciatic: {
    name: "Sciatic nerve",
    what: "The thickest nerve in the body, running down the back of the thigh.",
    how: "It splits above the knee into the nerves of the lower leg and foot. Pressure on its roots in the lower back causes the shooting leg pain called sciatica.",
  },
  obturator: {
    name: "Obturator nerve",
    what: "The nerve to the inner-thigh muscles.",
    how: "It leaves the pelvis through a large hole in the hip bone, the obturator foramen, to reach the adductors.",
  },

  /* ── endocrine ── */
  hypothalamus: {
    name: "Hypothalamus",
    what: "A small region at the base of the brain that links the nervous system to the hormone system.",
    how: "It senses temperature, thirst, hunger and signals from the body clock, and tells the pituitary which hormones to release.",
    links: ["sleep", "metabolism"],
    plate: "brain",
  },
  pituitary: {
    name: "Pituitary gland",
    what: "A pea-sized gland under the brain that directs many other glands.",
    how: "Its hormones set the pace of the thyroid, adrenal glands, ovaries and testes, and control growth, milk production and how much water the kidneys keep.",
  },
  pineal: {
    name: "Pineal gland",
    what: "A tiny gland deep in the brain that releases melatonin at night.",
    how: "Darkness lets melatonin rise in the evening and signals night to the body. Bright light from screens before bed holds it back and delays the body clock.",
    facts: [["Tablet before bed", "melatonin about 55% lower", "chang2015"]],
    care: "Dim screens and lights in the hour before bed.",
    careSrc: ["chang2015"],
    links: ["sleep", "eyes"],
  },
  thyroid: {
    name: "Thyroid gland",
    what: "A butterfly-shaped gland in the neck that sets the body's metabolic pace.",
    how: "Its hormones need iodine from food. The pituitary's TSH drives it, which is why a TSH blood test is the usual first check of thyroid function.",
    markers: ["tsh"],
    links: ["metabolism"],
  },
  parathyroid: {
    name: "Parathyroid glands",
    short: "Parathyroids",
    what: "Usually four rice-grain glands behind the thyroid that control calcium in the blood.",
    how: "When calcium falls they release parathyroid hormone, which frees calcium from bone, saves it in the kidneys and, with vitamin D, absorbs more from food.",
    markers: ["vitD"],
  },
  adrenal: {
    name: "Adrenal glands",
    short: "Adrenals",
    what: "Glands on top of each kidney that make stress and salt-balance hormones.",
    how: "The outer layer makes cortisol and aldosterone; the core releases adrenaline in a fright. Cortisol follows a daily rhythm, highest soon after waking.",
    links: ["mood", "sleep"],
  },

  /* ── cardiovascular ── */
  heart: {
    name: "Heart",
    what: "A muscular double pump: the right side sends blood through the lungs, the left side to the rest of the body.",
    how: "Four chambers and four valves keep blood flowing one way. Its own pacemaker, the sinoatrial node, starts each beat, usually 60 to 100 times a minute at rest.",
    facts: [
      ["Weight", "about 250–350 g", "openstaxHeart"],
      ["Output at rest", "about 5 L a minute", "openstaxCardiac"],
      ["Resting pulse", "60–100 a minute is typical", "ahaHeartRate"],
    ],
    care: "150 minutes of moderate activity a week and a blood pressure under 120/80 keep it in good shape.",
    careSrc: ["who2020", "aha2025"],
    links: ["heart", "movement"],
    plate: "heart",
    markers: ["ldl", "hdl", "trig"],
  },
  aorta: {
    name: "Aorta",
    what: "The body's largest artery, carrying blood out of the left ventricle.",
    how: "It arches over the heart, sends branches to the head and arms, then runs down in front of the spine and splits at about the level of the navel into the arteries of the legs.",
    plate: "heart",
    links: ["heart"],
  },
  venaCava: {
    name: "Venae cavae",
    short: "Vena cava",
    what: "The two great veins that return blood to the right side of the heart.",
    how: "The superior vena cava drains the head and arms; the inferior vena cava drains everything below the diaphragm, running beside the aorta.",
    plate: "heart",
  },
  pulmonary: {
    name: "Pulmonary vessels",
    short: "Lung vessels",
    what: "The short loop between the heart and the lungs.",
    how: "The pulmonary arteries are the only arteries that carry oxygen-poor blood, from the right ventricle to the lungs; the pulmonary veins bring oxygen-rich blood back to the left atrium.",
    plate: "lungs",
  },
  carotid: {
    name: "Carotid arteries",
    short: "Carotids",
    what: "The main arteries of the head and neck, one on each side.",
    how: "Each divides at about the level of the upper larynx into an internal branch for the brain and eye and an external branch for the face and scalp. You can feel its pulse beside the windpipe.",
    links: ["heart"],
  },
  jugular: {
    name: "Jugular veins",
    what: "The veins that drain the head and neck.",
    how: "The internal jugular runs beside the carotid artery; the external jugular is the vein you can sometimes see on the side of the neck when you strain.",
  },
  armArteries: {
    name: "Arteries of the arm",
    short: "Arm arteries",
    what: "The artery under the collarbone continues through the armpit and arm, then splits at the elbow into the radial and ulnar arteries.",
    how: "The brachial artery at the inner elbow is where a blood pressure cuff listens; the radial artery at the wrist is where you take your pulse.",
    links: ["heart"],
  },
  armVeins: {
    name: "Veins of the arm",
    short: "Arm veins",
    what: "Surface veins under the skin, plus deep veins that travel with the arteries.",
    how: "The surface veins at the inner elbow are where blood is usually drawn for tests.",
  },
  abdominalArteries: {
    name: "Arteries of the abdomen",
    short: "Gut arteries",
    what: "Branches of the aorta that feed the gut, liver, spleen and kidneys.",
    how: "The celiac trunk feeds the stomach, liver and spleen; two mesenteric arteries feed the intestines; the renal arteries carry a large share of every heartbeat to the kidneys.",
  },
  legArteries: {
    name: "Arteries of the leg",
    short: "Leg arteries",
    what: "The femoral artery runs down the thigh, continues behind the knee and splits into the arteries of the lower leg and foot.",
    how: "You can feel pulses in the groin, behind the knee, at the inner ankle and on top of the foot. Weak foot pulses can be an early sign of narrowed arteries.",
    links: ["heart", "movement"],
  },
  legVeins: {
    name: "Veins of the leg",
    short: "Leg veins",
    what: "Deep veins beside the arteries, and surface veins such as the great saphenous, the longest vein in the body.",
    how: "One-way valves and the squeeze of the calf muscles push blood upward against gravity. Sitting still for hours slows the flow, which is why walking breaks matter on long journeys.",
    links: ["movement"],
  },
  portalVein: {
    name: "Hepatic portal vein",
    short: "Portal vein",
    what: "Carries blood from the gut and spleen to the liver before it returns to the heart.",
    how: "Almost everything absorbed from the intestine, apart from most fat, passes through the liver first, so the liver can store nutrients and clear toxins and drugs.",
    facts: [["Share of the liver's blood", "about 75%", "statpearlsLiver"]],
    plate: "liver",
  },

  /* ── lymphatic ── */
  spleen: {
    name: "Spleen",
    what: "A fist-sized organ under the left ribs that filters the blood.",
    how: "It removes worn-out red blood cells, stores platelets and white cells, and starts immune responses to germs in the blood. People can live without it, but are then more prone to some infections.",
  },
  thymus: {
    name: "Thymus",
    what: "A gland behind the breastbone where T cells, the coordinators of immunity, are trained.",
    how: "It is largest in childhood and slowly turns to fat in adults, once it has stocked the body with T cells.",
  },
  tonsils: {
    name: "Tonsils and adenoids",
    short: "Tonsils",
    what: "Patches of lymph tissue around the throat that sample what you breathe and swallow.",
    how: "They form a ring at the back of the mouth and nose where immune cells meet germs early.",
  },
  thoracicDuct: {
    name: "Thoracic duct",
    what: "The main lymph vessel, which returns lymph to the blood at the base of the neck.",
    how: "It starts in the abdomen at a sac that collects milky, fat-rich lymph from the gut, runs up beside the aorta and drains into the large veins where the left jugular meets the vein from the arm.",
    plate: "digestion",
  },
  lymphNodes: {
    name: "Lymph nodes",
    what: "Bean-shaped filters along the lymph vessels, clustered in the neck, armpits and groin.",
    how: "Lymph from the tissues passes through them, and immune cells inside trap and respond to germs. They swell during an infection, which is why a doctor feels your neck.",
  },
  abdominalNodes: {
    name: "Abdominal lymph nodes",
    short: "Gut lymph nodes",
    what: "Nodes along the aorta and in the fold of tissue that holds the intestines.",
    how: "They filter lymph from the gut and pelvic organs before it reaches the thoracic duct.",
  },

  /* ── respiratory ── */
  nose: {
    name: "Nose and nasal cavity",
    short: "Nose",
    what: "Warms, moistens and filters the air you breathe in, and holds the sense of smell.",
    how: "Curled shelves of bone stir the air over a moist lining. Hairs and mucus catch dust, and tiny beating hairs (cilia) sweep it back to the throat to be swallowed.",
    plate: "lungs",
  },
  pharynx: {
    name: "Pharynx (throat)",
    short: "Pharynx",
    what: "The shared passage for air and food behind the nose and mouth.",
    how: "When you swallow, the soft palate seals off the nose and the epiglottis tips over the larynx, steering food into the oesophagus instead of the windpipe.",
    plate: "digestion",
  },
  larynx: {
    name: "Larynx (voice box)",
    short: "Larynx",
    what: "The cartilage box at the top of the windpipe that holds the vocal cords.",
    how: "Air from the lungs makes the vocal folds vibrate to produce your voice. The Adam's apple is the front of its largest cartilage.",
  },
  trachea: {
    name: "Trachea (windpipe)",
    short: "Trachea",
    what: "The tube from the larynx to the lungs, held open by C-shaped rings of cartilage.",
    how: "It splits into the right and left main bronchi. The right one is wider and steeper, so inhaled objects more often end up in the right lung.",
    plate: "lungs",
  },
  bronchialTree: {
    name: "Bronchial tree",
    what: "The airways that branch again and again, from the main bronchi down to the tiny air sacs.",
    how: "Larger airways have cartilage and a lining that carries mucus up and out; the smallest end in clusters of alveoli, where oxygen crosses into the blood.",
    facts: [["Alveoli", "about 480 million", "ochs2004"]],
    plate: "lungs",
  },
  lungRight: {
    name: "Right lung",
    what: "The larger lung, with three lobes.",
    how: "Two fissures divide it into upper, middle and lower lobes. It sits a little higher than the left because the liver lies beneath it.",
    plate: "lungs",
    links: ["movement"],
  },
  lungLeft: {
    name: "Left lung",
    what: "The smaller lung, with two lobes and a notch for the heart.",
    how: "One fissure divides it into upper and lower lobes; the upper lobe's tongue-shaped lingula matches the right middle lobe.",
    plate: "lungs",
    links: ["movement"],
  },
  diaphragm: {
    name: "Diaphragm",
    what: "The dome-shaped muscle under the lungs that does most of the work of quiet breathing.",
    how: "When it contracts it flattens and pulls the lungs down, drawing air in; when it relaxes, air flows back out. The oesophagus, aorta and vena cava pass through it.",
    plate: "lungs",
  },

  /* ── digestive ── */
  mouth: {
    name: "Mouth and tongue",
    short: "Mouth",
    what: "Where digestion starts: teeth cut and grind, saliva wets the food and starts breaking down starch.",
    how: "The tongue shapes chewed food into a soft ball, the bolus, and pushes it back to be swallowed.",
    plate: "digestion",
  },
  salivary: {
    name: "Salivary glands",
    what: "Three pairs of glands that make saliva: the parotid, submandibular and sublingual.",
    how: "Saliva moistens food, carries amylase that starts digesting starch, and protects the teeth.",
    plate: "digestion",
  },
  esophagus: {
    name: "Oesophagus",
    what: "The muscular tube that carries food from the throat to the stomach.",
    how: "Waves of muscle contraction (peristalsis) push each mouthful down, so you can swallow even lying down. A ring of muscle at the bottom keeps stomach acid from coming back up.",
    plate: "digestion",
  },
  stomach: {
    name: "Stomach",
    what: "A muscular bag that stores a meal, churns it with acid and starts digesting protein.",
    how: "Its lining makes hydrochloric acid, the enzyme pepsin and a thick mucus that protects the wall. It lets the soupy result, chyme, into the intestine a little at a time.",
    facts: [
      ["Size", "fist-sized empty, stretches to about 4 L", "openstaxStomach"],
      ["Acidity", "pH about 1.5–2.5", "openstaxBioDigestion"],
      ["Emptying", "2–5 hours", "lee2014"],
    ],
    plate: "digestion",
  },
  liver: {
    name: "Liver",
    what: "The largest gland: it makes bile, processes everything absorbed from the gut, stores fuel and clears toxins.",
    how: "It gets blood from two sources, the hepatic artery and the portal vein from the gut. Its cells make blood proteins and clotting factors, store glycogen and vitamins, and break down alcohol and drugs. It is the only solid organ that grows back after part of it is removed.",
    facts: [
      ["Weight", "about 1.5 kg", "openstaxLiver"],
      ["Bile", "about 1 litre a day", "openstaxLiver"],
      ["Blood supply", "75% portal vein, 25% hepatic artery", "statpearlsLiver"],
      ["Fatty liver", "about 30% of adults worldwide", "younossi2023"],
    ],
    care: "Keep alcohol low and waist in range: losing 3–5% of body weight reduces liver fat.",
    careSrc: ["chalasani2018"],
    links: ["metabolism"],
    plate: "liver",
    markers: ["alt", "ast", "alp", "ggt", "bili", "albumin"],
  },
  gallbladder: {
    name: "Gallbladder",
    what: "A small pouch under the liver that stores and concentrates bile.",
    how: "After a fatty meal, a gut hormone (cholecystokinin) makes it squeeze bile into the duodenum. Gallstones form when parts of the bile crystallise.",
    plate: "liver",
  },
  bileDucts: {
    name: "Bile ducts",
    what: "The tubes that carry bile from the liver and gallbladder to the duodenum.",
    how: "Ducts from the liver join the duct from the gallbladder to form the common bile duct, which meets the pancreatic duct and opens into the duodenum.",
    plate: "liver",
  },
  pancreas: {
    name: "Pancreas",
    what: "A gland behind the stomach that makes digestive enzymes and the hormones insulin and glucagon.",
    how: "Its juice, rich in enzymes and bicarbonate, flows into the duodenum to digest carbohydrate, protein and fat and to neutralise stomach acid. Clusters of cells called islets release insulin and glucagon to keep blood sugar steady.",
    links: ["metabolism"],
    plate: "digestion",
    markers: ["glucose", "hba1c"],
  },
  duodenum: {
    name: "Duodenum",
    what: "The first part of the small intestine, where bile and pancreatic juice meet the food.",
    how: "Its C-shaped loop wraps the head of the pancreas. It neutralises acid from the stomach, gets chemical digestion going and absorbs most of the iron in food.",
    plate: "digestion",
  },
  smallIntestine: {
    name: "Small intestine",
    what: "Several metres of coiled tube where most digestion and almost all absorption happen.",
    how: "Folds, finger-like villi and microscopic microvilli give it an enormous surface. Sugars and amino acids pass into the portal vein to the liver; fats pass into the lymph.",
    facts: [
      ["Inner surface", "about 30 m²", "helander2014"],
      ["Transit", "2–6 hours", "lee2014"],
    ],
    plate: "digestion",
  },
  colon: {
    name: "Large intestine (colon)",
    short: "Colon",
    what: "The last part of the gut: it absorbs water and salts and is home to most of the body's bacteria.",
    how: "It frames the small intestine: up the right side, across, and down the left. Its bacteria ferment fibre into short-chain fatty acids that feed the colon's lining.",
    facts: [
      ["Transit", "10–59 hours", "lee2014"],
      ["Bacteria in the body", "about 38 trillion, most of them here", "sender2016"],
    ],
    care: "At least 25 g of fibre a day from vegetables, fruit, legumes and whole grains feeds these bacteria.",
    careSrc: ["who2023fibre"],
    links: ["metabolism"],
    plate: "digestion",
  },
  appendix: {
    name: "Appendix",
    what: "A narrow pouch off the start of the colon, low on the right.",
    how: "It holds immune tissue and may act as a reserve of gut bacteria. When it is blocked and inflamed (appendicitis), pain often starts around the navel and moves to the lower right.",
  },
  rectum: {
    name: "Rectum and anus",
    short: "Rectum",
    what: "The last part of the gut, which holds stool until you choose to pass it.",
    how: "As the rectum stretches it creates the urge to go. An inner ring of muscle opens by reflex; the outer ring stays under your control.",
    plate: "digestion",
  },

  /* ── urinary ── */
  kidneys: {
    name: "Kidneys",
    what: "Two fist-sized organs that filter the blood, make urine and balance water, salts and acid.",
    how: "Each holds around a million nephrons, tiny filters that together clean about 180 litres of fluid a day and send almost all of it back to the blood. They also make hormones that raise red-cell production and help control blood pressure, and they activate vitamin D.",
    facts: [["Fluid filtered", "about 180 L a day, 99% returned", "openstaxUrine"]],
    care: "High blood pressure damages the kidneys' filters over time, so keep it in range.",
    careSrc: ["aha2025"],
    links: ["heart", "metabolism"],
    plate: "kidney",
    markers: ["egfr", "creatinine"],
  },
  ureters: {
    name: "Ureters",
    what: "Two thin muscular tubes that carry urine from the kidneys to the bladder.",
    how: "Waves of muscle contraction push urine down, so it flows even when you lie flat. A kidney stone stuck in a ureter is one of the most painful things a body can feel.",
    plate: "kidney",
  },
  bladder: {
    name: "Urinary bladder",
    short: "Bladder",
    what: "A stretchy muscular bag that stores urine.",
    how: "As it fills, stretch sensors signal the brain. The two ureters enter and the urethra leaves at a smooth triangle at its base, the trigone.",
    plate: "kidney",
  },
  urethra: {
    name: "Urethra",
    what: "The tube that carries urine out of the body.",
    how: "It is about 4 cm long in women and about 20 cm in men, one reason bladder infections are more common in women.",
  },

  /* ── reproductive ── */
  uterus: {
    name: "Uterus",
    what: "A muscular organ where a fertilised egg implants and a baby grows.",
    how: "Its lining thickens and sheds in the menstrual cycle, steered by hormones from the ovaries. Its thick muscular wall contracts in labour.",
  },
  tubes: {
    name: "Fallopian tubes",
    what: "Tubes that catch an egg released by the ovary and carry it toward the uterus.",
    how: "Fertilisation usually happens here. Finger-like fringes sweep the egg in; beating cilia and muscle waves move it along.",
  },
  ovaries: {
    name: "Ovaries",
    what: "Two almond-sized glands that release eggs and make oestrogen and progesterone.",
    how: "About once a month a follicle matures and releases an egg. The hormones they make run the menstrual cycle and also help protect bone.",
  },
  vagina: {
    name: "Vagina",
    what: "The muscular canal from the cervix to the outside, which is also the birth canal.",
    how: "Its lining is kept slightly acidic by resident bacteria that help protect against infection.",
  },
  testes: {
    name: "Testes",
    what: "Two glands in the scrotum that make sperm and testosterone.",
    how: "They sit outside the body because sperm production works best a few degrees below core temperature.",
  },
  vasDeferens: {
    name: "Vas deferens",
    what: "The tube that carries sperm from the testis up into the pelvis.",
    how: "It loops over the ureter and joins the duct of the seminal vesicle behind the bladder. It is the tube cut in a vasectomy.",
  },
  seminalVesicles: {
    name: "Seminal vesicles",
    what: "Glands behind the bladder that make most of the fluid in semen.",
    how: "Their fluid is rich in fructose, an energy source for sperm.",
  },
  prostate: {
    name: "Prostate gland",
    short: "Prostate",
    what: "A walnut-sized gland below the bladder that adds fluid to semen.",
    how: "It surrounds the urethra, so when it grows with age it can slow the flow of urine.",
  },

  /* ── integumentary ── */
  skin: {
    name: "Skin",
    what: "The body's largest organ: a waterproof, self-repairing barrier that senses touch and controls heat.",
    how: "The outer epidermis renews itself constantly from below; the dermis holds blood vessels, nerves, sweat glands and hair roots; a layer of fat underneath insulates. Sunlight on the skin makes vitamin D.",
    care: "Shade, clothing and sunscreen protect it from ultraviolet damage.",
    links: ["metabolism"],
  },
  nails: {
    name: "Hair and nails",
    short: "Nails",
    what: "Hard keratin structures that grow from the skin.",
    how: "Nails protect the fingertips and help with fine grip; hair keeps the head warm and shields it from the sun. Both grow from living roots; what you see is dead keratin.",
  },
};

/** Systems a part appears in, first its own. */
export function partName(id: string): string {
  return PARTS[id]?.name ?? id;
}

export function partLabel(id: string): string {
  const p = PARTS[id];
  return p?.short ?? p?.name ?? id;
}
