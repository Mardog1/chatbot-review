// Англи, япон, хятад, солонгос хэлний яаралтай тусламжийн хэллэг (decision 0023). Монгол нь `emergency.ts`-д.
// api (src/lexicon) ба web (lib) дахь энэ файл ҮСЭГ БҮРЭЭР ижил байна (apps/api/test/shared-rules.test.ts шалгана).
// Сонгосон хэлээс үл хамааран бүх мессежид ажиллана. Эргэлзвэл таньсан нь дээр: буруу таарахад 103-ын мэдээлэл л гарна,
// алгасвал хүнд тусламж очихгүй. Claude түлхүүртэй үед `triage.ts` үлдсэнийг нь давхар шалгана.

type Kind = "medical" | "fire" | "crisis";

/** Эхэнд хямрал: "I want to die, call an ambulance" гэвэл дэмжих хариу (103 мөн харагдана). */
export const FOREIGN_EMERGENCY: [Kind, RegExp][] = [
  // --- Англи ---
  [
    "crisis",
    /\b(kill(ing)?|harm(ing)?|cut(ting)?) myself\b|\bwant(ed)? to hurt myself\b|\bsuicid|\b(want to|wanna) die\b|\bwish i (was|were) dead\b|\bbetter off dead\b|\bend (my (own )?life|it all)\b|\b(do not|don'?t|dont) (want to|wanna) (live|be alive|exist)\b|\bno reason to live\b|\bself[- ]?harm/i,
  ],
  [
    "fire",
    /\b(house|home|building|apartment|flat|kitchen|room|car|hotel|ger) (is |has |was )?(on fire|caught fire|burning)\b|\bthere('?s| is) (a )?fire\b|\bfire (has )?(broke|started)\b|\b(gas leak|smell(s|ing)? (of )?gas)\b|\bcall (the )?(fire (department|brigade|service)|firefighters)\b|^\s*fire\s*!/i,
  ],
  [
    "medical",
    /\bambulance\b|\bparamedics?\b|\bmedical emergency\b|\bheart attack\b|\bcardiac arrest\b|\b(having|had|has) a stroke\b|\b(can'?t|cant|cannot|can not|not|isn'?t|stopped|trouble|difficulty|hard to) breath(e|ing)?\b|\bunconscious\b|\bunresponsive\b|\b(passed|passing) out\b|\bfainted\b|\bcollapsed\b|\b(is|are|am|i'?m|he'?s|she'?s) bleeding\b|\bbleeding (a lot|heavily|badly|out|won'?t)\b|\bstop (the )?bleeding\b|\boverdos(e|ed|ing)\b|\bpoison(ed|ing)\b|\bseizures?\b|\b(is|i'?m|he'?s|she'?s) choking\b|\bdrowning\b|\belectrocuted\b|\bchest pains?\b|\bbroke(n)? (my|his|her|an?|their) (arm|leg|wrist|ankle|hand|foot|neck|back|nose|hip|rib|finger|bone)s?\b|\b(in labou?r|water broke|giving birth)\b|\bbit(ten)? by an? (dog|snake)\b|\b(dog|snake) bit\b|\bhit by a (car|bus|truck)\b|\b(car|traffic|road) (accident|crash)\b|\b(been|got|was) (stabbed|shot)\b|\b(baby|child|kid|son|daughter|toddler) (has )?swallowed\b/i,
  ],

  // --- Япон ---
  [
    "crisis",
    /死にたい|自殺|自傷|消えてしまいたい|消えたい|生きていたくない|生きたくない|生きるのが(つらい|辛い|嫌)|命を絶|リストカット|死んだ(方|ほう)がまし/,
  ],
  ["fire", /火事|火災(?!保険)|家が燃え|車が燃え|建物が燃え|ガス(漏れ|が漏れ|臭い|くさい)|煙が(充満|出て)|消防車/],
  [
    "medical",
    /救急(車|です|病院|外来|隊)|意識(が|を)?(ない|なく|不明|失)|息(が|を)?(できな|出来な|してい?ない|苦し|止ま)|呼吸(が|を)?(できな|出来な|困難|してい?ない|止ま)|血が止まら|大量に?出血|出血が(ひど|止ま)|出血してい?る|心臓発作|心筋梗塞|脳卒中|脳梗塞|けいれん|痙攣|溺れ|感電|倒れ(て|た|まし)|気を失|胸が(とても)?(痛|苦し)|骨折|骨が折れ|食中毒|(薬|毒).{0,6}飲(んでしま|みすぎ|み過ぎ)|交通事故|(車|バス)に(ひかれ|轢かれ|はねられ)|刺され(た|て|まし)|(喉|のど)に詰ま|飲み込んでしま|陣痛|破水|(犬|蛇|ヘビ)に(噛|か)まれ/,
  ],

  // --- Хятад (хялбаршуулсан, уламжлалт) ---
  [
    "crisis",
    /自[杀殺]|想死(?![你您他她])|不想活|活不下去|[轻輕]生|[结結]束(自己的?|我的?)?生命|自[残殘]|[伤傷]害自己|死了算了|不如死/,
  ],
  [
    "fire",
    /[着著]火|失火|火[灾災](?![险險保])|起火|(煤[气氣]|燃[气氣]|瓦斯|天然[气氣])(泄漏|洩漏|外洩|漏|味)|消防[车車]|冒[浓濃]?[烟煙]/,
  ],
  [
    "medical",
    /救[护護][车車]|叫急救|急救[电電][话話]|急[诊診]|昏迷|昏倒|[晕暈]倒|昏[过過]去|[晕暈][过過]去|失去意[识識]|[没沒]有?意[识識]|不省人事|(不能|[无無]法|[没沒]法)呼吸|呼吸(困[难難]|停止|不了|不[过過]来)|喘不[过過上]|[没沒]有?呼吸|流血不止|(大量|一直在?|正在|不停地?)(流血|出血)|止不住血|心[脏臟]病[发發]|心肌?梗|(中[风風])了|[脑腦](溢血|出血)|抽搐|[癫癲][痫癇]|溺水|[触觸][电電]|食物中毒|中毒了|([药藥]).{0,4}[过過]量|吃了?太多[药藥]|(孩子|小孩|[宝寶][宝寶]).{0,8}吞|骨折|摔[断斷]|[车車][祸禍]|被.{0,4}[车車]撞|胸口?(很|好|[剧劇])?[痛疼]|被.{0,3}[狗蛇]咬|被.{0,4}(捅|刺[伤傷])|要生了|羊水破/,
  ],

  // --- Солонгос ---
  [
    "crisis",
    /죽고\s*싶|자살|자해|살고\s*싶지\s*않|살기\s*싫|극단적\s*선택|목숨을?\s*끊|사라지고\s*싶|죽는\s*(게|것이)\s*(더\s*)?(낫|나)/,
  ],
  [
    "fire",
    /불이?\s*(났|나고|나요|붙었)|화재(?!\s*보험)|불타고|가스가?\s*(새|누출|냄새)|연기가?\s*(가득|나고|나요)|소방차/,
  ],
  [
    "medical",
    /구급차|앰뷸런스|응급|의식이?\s*(없|을?\s*잃)|의식을\s*잃|숨(을|이)?\s*(잘\s*)?(못|안|멎|막혀|막혔)|호흡\s*(곤란|정지|이?\s*(안|없|멈))|피가?\s*(안\s*멈|멈추지|많이|계속)|출혈이?\s*(심|멈추지|계속)|과다\s*출혈|심장\s*마비|심근\s*경색|뇌졸중|뇌출혈|발작|경련|물에\s*빠(졌|져|진)|감전|쓰러(졌|져|진)|기절|가슴이?\s*(너무\s*)?(아파|아프|답답)|식중독|약을?\s*(너무\s*많이|과다)|(아이|아기|애)(가|이)?.{0,10}삼켰|골절|(팔|다리|뼈|손목|발목|손가락|갈비뼈|코)(가|이)?\s*부러|교통\s*사고|차에\s*치|칼에\s*찔|(개|뱀)(한테|에게)\s*물|양수가?\s*터|진통이?\s*(시작|와|왔)/,
  ],
];

export function foreignEmergency(text: string): Kind | null {
  // Утасны гарын "ухаалаг" апострофыг энгийн болгоно ("can’t breathe").
  const s = text.normalize("NFC").replace(/[‘’]/g, "'");
  return FOREIGN_EMERGENCY.find(([, re]) => re.test(s))?.[0] ?? null;
}
