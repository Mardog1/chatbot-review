import type { Lang } from "../i18n/lang.js";

// Гадаад хэлээр бичсэн мессежийг манай дүрмүүд (intents, products, location) ойлгох монгол skeleton үгс рүү
// буулгана (decision 0023): "近くの薬局" → "oirhon emiin san". Ингэснээр дүрэм бүрийг таван хэлээр давтахгүй.
// Орчуулга биш: зөвхөн танигдсан үгсийг авна. Claude, яаралтай тусламжийн шалгалтад эх текст нь очно.
// Дараалал чухал: урт, тодорхой хэллэг эхэнд ("coffee shop" нь "shop"-оос өмнө); таарсан хэсэг текстээс хасагдана.

type Vocab = [RegExp, string][];
type ForeignLang = Exclude<Lang, "mn">;

const EN: Vocab = [
  [/\b(wrong|incorrect|change|fix)( my| the)? location\b|\blocation is (wrong|incorrect)\b/g, "bairshil buruu"],
  [
    /\bhow (do i|to|can i) (write |leave |post )?(a )?(product )?reviews?( an?| the)?( products?)?\b/g,
    "baraanii review yaj hiih ve",
  ],
  [/\b(review|rate) an? product\b|\bproduct reviews?\b/g, "baraand review uldeeh"],
  [/\b(24[ -]?(hours?|hrs?|h|\/ ?7)|24\/7|all[ -]night|late[ -]night|open at night|overnight)\b/g, "24 tsag"],
  // Газар: олон үгтэй, тодорхой нь эхэнд
  [/\b(internet cafes?|pc (bangs?|cafes?|rooms?|gaming( cafes?)?|games?)|gaming cafes?|esports?)\b/g, "pc togloom"],
  [/\b(coffee ?shops?|coffee ?houses?|cafes?|cafés?|coffee|latte|espresso)\b/g, "kofe"],
  [/\b(pet|animal) (hospitals?|clinics?)\b|\bvet(erinar(y|ian))?s?\b/g, "mal emneleg"],
  [/\bdentists?\b|\bdental( clinics?)?\b/g, "shudnii emneleg"],
  [/\b(gas|petrol|fuel|filling) stations?\b|\b(gas|petrol|gasoline|fuel|diesel)\b/g, "shatahuun"],
  [/\b(car ?wash(es)?)\b/g, "mashin ugaalga"],
  [/\b(tires?|tyres?)( shops?| repairs?)?\b/g, "mashin dugui"],
  [/\b((car|auto|vehicle) (repairs?|services?|mechanics?|parts)|mechanics?|garages?)\b/g, "avto zasvar"],
  [/\b(phone|mobile) repairs?\b/g, "utas zasvar"],
  [/\b(computer|laptop) repairs?\b/g, "komputer zasvar"],
  [/\b(shoe|boot) repairs?\b|\bcobblers?\b/g, "gutal zasvar"],
  [/\b(supplements?|protein( powder)?|creatine)( (shops?|stores?))?\b/g, "supplement"],
  [/\b(movie theat(er|re)s?|cinemas?|movies?|films?)\b/g, "kino"],
  [/\b(barbers?( ?shops?)?|hair ?dressers?|hair ?cuts?|hair salons?)\b/g, "uschin"],
  [/\bmassages?\b/g, "massaj"],
  [/\b(saunas?|spas?)\b/g, "sauna"],
  [
    /\b(beauty|cosmetics?) (shops?|stores?|salons?)\b|\bbeauty\b|\b(nail )?salons?\b|\bmanicures?\b/g,
    "goo saihnii salon",
  ],
  [/\b(currency|money) exchanges?\b|\bexchange (money|currency)\b/g, "mongo solih"],
  [/\b(atms?|cash ?machines?|withdraw cash)\b/g, "atm"],
  [/\bbanks?\b/g, "bank"],
  [/\b(laundr(y|ies)|laundromats?|dry[ -]?clean(ers?|ing)?)\b/g, "himi tseverlegee"],
  [/\b(tailors?|clothes alterations?)\b/g, "oyodol"],
  [/\b(locksmiths?|key cutting)\b/g, "tulhuur"],
  [/\bpost offices?\b/g, "shuudan"],
  [/\b(photo ?copy|copy shops?|print(ing)? shops?|photo studios?)\b/g, "foto huvilah"],
  [/\b(opticians?|eyeglasses|glasses shops?)\b/g, "optik"],
  [/\b(trampolines?( parks?)?)\b/g, "batut"],
  [
    /\b(kids'?|children'?s?) (play ?(areas?|centers?|centres?|grounds?)|indoor play\w*)\b|\bplay ?(centers?|centres?|grounds?)\b|\barcades?\b/g,
    "togloomiin tuv",
  ],
  [/\bbowling( alleys?)?\b/g, "bouling"],
  [/\b(billiards?|pool halls?|snooker)\b/g, "billiard"],
  [/\btennis( courts?)?\b/g, "tennis"],
  [/\b(hik(e|es|ing)|trekking)( trails?)?\b/g, "hiking"],
  [/\b(rock |indoor )?climbing( gyms?)?\b/g, "climbing"],
  [/\bescape rooms?\b/g, "escape"],
  [/\bgolf( courses?)?\b/g, "golf"],
  [/\b(karaoke|ktv)( bars?| places?)?\b/g, "karaoke"],
  [/\b(swimming pools?|swimming)\b/g, "bassein"],
  [/\b(gyms?|fitness( centers?| centres?)?|yoga( studios?)?|pilates|workout|sports? halls?)\b/g, "fitness zaal"],
  [/\b(fun things to do|things to do|entertainment|amusement( parks?)?|leisure|fun places?)\b/g, "zugaa tsengel"],
  [/\bnight ?clubs?\b/g, "nightclub"],
  [/\b(bars?|pubs?|beers?|cocktails?)\b/g, "baar"],
  [/\b(pharmac(y|ies)|drug ?stores?|medicines?)\b/g, "emiin san"],
  [/\b(hospitals?|clinics?|doctors?)\b/g, "emneleg"],
  [/\b(supermarkets?|grocer(y|ies)( stores?)?|convenience stores?|mini ?marts?)\b/g, "supermarket"],
  // Бараа
  [/\b(moisturi[sz]ers?|face creams?|lotions?|sunscreens?|serums?|skin ?care( products?)?)\b/g, "nuurnii tos"],
  [/\b(cosmetics?|make-?up|lipsticks?|mascaras?)\b/g, "goo saihni baraa"],
  [/\b(shampoos?|hair ?care( products?)?)\b/g, "shampun"],
  [/\b(perfumes?|fragrances?)\b/g, "unerten"],
  [/\b(laundry )?detergents?\b/g, "ugaalgiin nuntag"],
  [/\bsmart ?watch(es)?\b/g, "uhaalag tsag"],
  [/\b(milk|yogh?urts?)\b/g, "suu tarag"],
  [
    /\b(restaurants?|food|eat|eating|lunch|dinner|breakfast|diners?|meals?|dumplings?|bbq|barbecue|noodles?|burgers?)\b/g,
    "hool",
  ],
  [/\bpizzas?\b/g, "pizza"],
  [/\b(products?|items? to buy)\b/g, "baraa"],
  [/\b(shops?|stores?|malls?|markets?|shopping)\b/g, "delguur"],
  [/\b(repairs?|fix)\b/g, "zasvar"],
  // Нэмэлт утга
  [/\b(that (place|one|movie|film|restaurant|cafe)|over there|about it)\b/g, "ter"],
  [
    /\b(top[ -]rated|highly[ -]rated|well[ -]reviewed|good|great|best|popular|(good|high) (reviews?|ratings?)|ratings?|reviews?)\b/g,
    "unelgee sain",
  ],
  [/\b(recommend(ations?|ed)?|suggest(ions?)?)\b/g, "sanal bolgo"],
  [/\b(near(by|est)?|closest|close by|around (me|here)|near (me|here))\b/g, "oirhon"],
  [/\bwhere\b/g, "haana"],
];

const JA: Vocab = [
  [
    /(位置|場所|現在地)(情報)?(が|は)?(違|間違|ちが|正しくな)[^\s。]*|(位置|場所)を(変更|変え|直)[^\s。]*/g,
    "bairshil buruu",
  ],
  [/(商品の?)?レビューの?(書き方|方法)|レビューはどう(やって)?(書|す)[^\s。]*/g, "baraanii review yaj hiih ve"],
  [/商品を?(レビュー|評価)(する|したい|を書く)?|商品レビュー(を書く)?/g, "baraand review uldeeh"],
  [/24時間(営業)?|２４時間(営業)?|深夜(営業)?|夜中/g, "24 tsag"],
  [/(ネット|インターネット|漫画|PC|ゲーム)カフェ(（PCゲーム）)?|PCゲーム|ゲーミング|PCバン/gi, "pc togloom"],
  [/カフェ|喫茶店?|コーヒー(ショップ)?|珈琲/g, "kofe"],
  [/動物病院|獣医/g, "mal emneleg"],
  [/歯医者|歯科(医院)?/g, "shudnii emneleg"],
  [/ガソリンスタンド|ガソリン|給油所?/g, "shatahuun"],
  [/洗車(場)?/g, "mashin ugaalga"],
  [/タイヤ(の?(修理|交換))?|パンク/g, "mashin dugui"],
  [/(車|自動車)の?(修理|整備)(工場)?|自動車サービス|カーサービス/g, "avto zasvar"],
  [/(スマホ|携帯|電話)の?修理/g, "utas zasvar"],
  [/(パソコン|PC)の?修理/gi, "komputer zasvar"],
  [/靴の?修理/g, "gutal zasvar"],
  [/サプリ(メント)?|プロテイン/g, "supplement"],
  [/映画館?|シネマ/g, "kino"],
  [/美容室|美容院|床屋|理髪店|ヘアサロン|散髪/g, "uschin"],
  [/マッサージ/g, "massaj"],
  [/サウナ|スパ(?!ゲ)/g, "sauna"],
  [/(コスメ|化粧品)(ショップ|店|のお?店)|美容サロン|ネイル(サロン)?|エステ/g, "goo saihnii salon"],
  [/両替(所)?|外貨/g, "mongo solih"],
  [/ATM|ＡＴＭ|現金を?引き出/gi, "atm"],
  [/銀行/g, "bank"],
  [/クリーニング(店)?|コインランドリー|洗濯(?!洗剤)/g, "himi tseverlegee"],
  [/仕立て(屋)?|洋服のお?直し/g, "oyodol"],
  [/合鍵|鍵屋/g, "tulhuur"],
  [/郵便局/g, "shuudan"],
  [/コピー(店|ショップ)?|写真(館|店)/g, "foto huvilah"],
  [/メガネ(店|屋)?|眼鏡(店|屋)?/g, "optik"],
  [/トランポリン/g, "batut"],
  [/(子ども|子供|キッズ)の?(遊び場|プレイ\S*)|遊び場|ゲームセンター|ゲーセン/g, "togloomiin tuv"],
  [/ボウリング(場)?|ボーリング(場)?/g, "bouling"],
  [/ビリヤード(場)?/g, "billiard"],
  [/テニス(コート)?/g, "tennis"],
  [/ハイキング|登山|山登り/g, "hiking"],
  [/クライミング|ボルダリング/g, "climbing"],
  [/脱出ゲーム/g, "escape"],
  [/ゴルフ(場)?/g, "golf"],
  [/カラオケ/g, "karaoke"],
  [/プール|水泳/g, "bassein"],
  [/ジム|フィットネス(クラブ)?|ヨガ(スタジオ)?|ピラティス|スポーツ施設/g, "fitness zaal"],
  [/レジャー(施設)?|遊べる(場所|ところ)|娯楽(施設)?|遊園地|遊びに行/g, "zugaa tsengel"],
  [/ナイトクラブ/g, "nightclub"],
  [/居酒屋|バー(?!ガ|ベ)|パブ|ビール|飲み屋/g, "baar"],
  [/薬局|ドラッグストア|薬屋|薬を?(買|ほし|欲し)/g, "emiin san"],
  [/病院|クリニック|診療所|医者/g, "emneleg"],
  [/スーパー(マーケット)?|コンビニ|食料品店/g, "supermarket"],
  [/保湿(クリーム)?|フェイスクリーム|クリーム|乳液|美容液|日焼け止め|スキンケア(用品|商品)?|化粧水/g, "nuurnii tos"],
  [/コスメ|化粧品|メイク(用品)?|口紅/g, "goo saihni baraa"],
  [/シャンプー|ヘアケア(用品|商品)?/g, "shampun"],
  [/香水|フレグランス/g, "unerten"],
  [/(洗濯)?洗剤/g, "ugaalgiin nuntag"],
  [/スマートウォッチ/g, "uhaalag tsag"],
  [/牛乳|ヨーグルト/g, "suu tarag"],
  [
    /レストラン|飲食店|食堂|ご飯|ごはん|食事|ランチ|ディナー|夕食|昼食|朝食|朝ごはん|食べ(る|たい|られ|物)|餃子|バーガー|ラーメン|焼肉/g,
    "hool",
  ],
  [/ピザ/g, "pizza"],
  [/商品|製品/g, "baraa"],
  [/お店|ショップ|デパート|市場|買い物|売店|商店/g, "delguur"],
  [/修理/g, "zasvar"],
  [/そこ(?!の駅)|あそこ|その(映画|店|場所|レストラン)|あの(映画|店|場所|レストラン)/g, "ter"],
  [/(評価|評判|口コミ|レビュー)(が|の)?(高|良|よ|い)い?|人気の?|おいしい|美味しい|一番良い/g, "unelgee sain"],
  [/おすすめ|オススメ|お勧め|薦め|勧め/g, "sanal bolgo"],
  [/(一番|いちばん|最も)?(近く|近い)の?|最寄り?の?|付近|周辺/g, "oirhon"],
  [/どこ/g, "haana"],
];

// Хялбаршуулсан ба уламжлалт бичлэгийг нэг дор: [药藥] гэх мэт.
const ZH: Vocab = [
  [/位置(信息)?(不[对對]|[错錯][误誤了]?|不正[确確])|(更改|修改|更[换換])位置/g, "bairshil buruu"],
  [
    /(怎么|怎麼|如何)(给|給)?(商品|[产產]品)?(写|寫|[发發])?(商品|[产產]品)?(的)?([点點][评評]|[评評][价價])(商品)?/g,
    "baraanii review yaj hiih ve",
  ],
  [/([点點][评評]|[评評][价價])(商品|[产產]品)|(商品|[产產]品)([点點][评評])/g, "baraand review uldeeh"],
  [/24小[时時]([营營][业業])?|二十四小[时時]|通宵|深夜|半夜/g, "24 tsag"],
  [/[网網](吧|咖)|[电電][竞競](馆|館)?|PC游[戏戲]/gi, "pc togloom"],
  [/咖啡([店厅廳馆館])?/g, "kofe"],
  [/([宠寵]物|[动動]物)[医醫]院|[兽獸][医醫]/g, "mal emneleg"],
  [/牙(科(诊所|診所)?|[医醫])/g, "shudnii emneleg"],
  [/加油(站)?|汽油|柴油/g, "shatahuun"],
  [/洗[车車]([店场場行])?/g, "mashin ugaalga"],
  [/[轮輪]胎|[补補]胎/g, "mashin dugui"],
  [/修[车車]([店厂廠行])?|汽[车車]([维維]修|服[务務]|修理)/g, "avto zasvar"],
  [/修手[机機]|手[机機]([维維]修|修理)/g, "utas zasvar"],
  [/修[电電][脑腦]|[电電][脑腦]([维維]修|修理)/g, "komputer zasvar"],
  [/修鞋/g, "gutal zasvar"],
  [/蛋白粉|健身[补補][剂劑]|[补補][剂劑]/g, "supplement"],
  [/[电電]影([院城])?/g, "kino"],
  [/理[发髮]([店馆館])?|美[发髮]([店厅廳])?|剪[发髮头頭]+/g, "uschin"],
  [/按摩/g, "massaj"],
  [/桑拿|水[疗療]/g, "sauna"],
  [/化[妆妝]品店|美容([店院沙龙龍]+)|美甲([店])?|美容/g, "goo saihnii salon"],
  [/[换換][钱錢]|[货貨][币幣]兑?[换換]|兑[换換]|外[币幣]|外[汇匯]/g, "mongo solih"],
  [/ATM|[自][动動]?取款[机機]|取款[机機]|取[钱錢现現]+/gi, "atm"],
  [/[银銀]行/g, "bank"],
  [/干洗([店])?|乾洗([店])?|洗衣([店房])?(?![粉液])/g, "himi tseverlegee"],
  [/裁[缝縫]([店])?/g, "oyodol"],
  [/配[钥鑰]匙|[开開][锁鎖]/g, "tulhuur"],
  [/[邮郵](局|政)/g, "shuudan"],
  [/[复複]印([店])?|打印([店])?|照相[馆館]/g, "foto huvilah"],
  [/眼[镜鏡]([店])?/g, "optik"],
  [/蹦床([馆館公园園]+)?/g, "batut"],
  [/[儿兒]童(游[乐樂]|[乐樂][园園])\S{0,3}|游[乐樂][场場]|[电電]玩城/g, "togloomiin tuv"],
  [/保[龄齡]球([馆館])?/g, "bouling"],
  [/[台檯]球([厅廳馆館])?|桌球/g, "billiard"],
  [/[网網]球([场場馆館])?/g, "tennis"],
  [/徒步|爬山|登山/g, "hiking"],
  [/攀岩([馆館])?/g, "climbing"],
  [/密室(逃[脱脫])?/g, "escape"],
  [/高[尔爾]夫(球[场場])?/g, "golf"],
  [/KTV|卡拉OK/gi, "karaoke"],
  [/游泳([池馆館])?/g, "bassein"],
  [/健身([房中心]+)?|瑜伽([馆館])?|普拉提|[体體]育[馆館]/g, "fitness zaal"],
  [/休[闲閒](娱[乐樂]|娛樂)?([场場]所)?|(娱[乐樂]|娛樂)([场場]所)?|好玩的?(地方)?/g, "zugaa tsengel"],
  [/夜[总總]?[会會店]/g, "nightclub"],
  [/酒吧|啤酒|喝酒/g, "baar"],
  [/[药藥]([店房])|[买買][药藥]/g, "emiin san"],
  [/[医醫]院|[诊診]所|[医醫]生/g, "emneleg"],
  [/超市|便利店/g, "supermarket"],
  [/面霜|[润潤][肤膚]([霜露乳])?|防[晒曬]霜?|精[华華](液)?|[护護][肤膚]品?/g, "nuurnii tos"],
  [/化[妆妝]品|彩[妆妝]|口[红紅]/g, "goo saihni baraa"],
  [/洗[发髮](水|露|精)|[护護][发髮]([产產]品|素)?/g, "shampun"],
  [/香水/g, "unerten"],
  [/洗衣[粉液]|洗[涤滌][剂劑]/g, "ugaalgiin nuntag"],
  [/智能手[表錶]|智慧手[表錶]/g, "uhaalag tsag"],
  [/牛奶|酸奶|優格/g, "suu tarag"],
  [
    /餐[厅廳馆館]|[饭飯][店馆館]|吃([饭飯]|的|什么|什麼|午|晚|早)?|美食|午[饭飯餐]|晚[饭飯餐]|早[饭飯餐点點]|[饺餃]子|包子|[汉漢]堡|火[锅鍋]|面[馆館]|烤肉/g,
    "hool",
  ],
  [/披[萨薩]|比[萨薩]/g, "pizza"],
  [/商品|[产產]品/g, "baraa"],
  [/商店|商[场場]|市[场場]|[购購]物|小[卖賣]部/g, "delguur"],
  [/修理|[维維]修/g, "zasvar"],
  [/那[里裡边邊]|那(家|部|[个個])(店|[电電]影|餐[厅廳]|地方)?/g, "ter"],
  [
    /([评評][价價分]|口碑|[点點][评評])(最)?(高|好|不[错錯])的?|好[评評]|最好的?|好吃的?|受[欢歡]迎的?|不[错錯]的?/g,
    "unelgee sain",
  ],
  [/推[荐薦]/g, "sanal bolgo"],
  [/(离|離)我(最)?近的?|附近的?|最近的?|周[边邊]的?/g, "oirhon"],
  [/哪[里裡儿兒]|在哪/g, "haana"],
];

const KO: Vocab = [
  [
    /(위치|장소)(가|는)?\s*(틀|잘못|달라|이상|안\s*맞)[^\s.]*|위치(를)?\s*(변경|바꾸|바꿔|수정)[^\s.]*/g,
    "bairshil buruu",
  ],
  [/(제품|상품)?\s*(리뷰|후기)(는|를)?\s*(어떻게|쓰는\s*(법|방법)|작성\s*방법)[^.?!]*/g, "baraanii review yaj hiih ve"],
  [/(제품|상품)(에)?\s*(리뷰|후기)(를)?\s*(쓰기|남기기|작성|쓰고|남기고)?[^\s.]*/g, "baraand review uldeeh"],
  [/24\s*시간?|이십사\s*시간|심야|밤새|새벽/g, "24 tsag"],
  [/PC\s*방|피시방|피씨방|인터넷\s*카페|PC\s*게임/gi, "pc togloom"],
  [/(?<!(키즈|방탈출)\s?)카페|커피(숍|샵|\s*전문점)?/g, "kofe"],
  [/동물\s*병원|수의사/g, "mal emneleg"],
  [/치과(\s*병원)?/g, "shudnii emneleg"],
  [/주유소|주유|휘발유|기름\s*(넣|을)|경유/g, "shatahuun"],
  [/세차장?/g, "mashin ugaalga"],
  [/타이어(\s*(수리|교체|가게))?|펑크/g, "mashin dugui"],
  [/(자동차|차량|차)\s*(수리|정비|서비스)(소)?|카센터|정비소/g, "avto zasvar"],
  [/(휴대폰|핸드폰|폰|스마트폰)\s*수리/g, "utas zasvar"],
  [/(컴퓨터|노트북)\s*수리/g, "komputer zasvar"],
  [/(구두|신발)\s*(수선|수리)/g, "gutal zasvar"],
  [/보충제|프로틴|단백질/g, "supplement"],
  [/영화관?|극장|시네마/g, "kino"],
  [/미용실|이발소|헤어샵|머리\s*자르/g, "uschin"],
  [/마사지/g, "massaj"],
  [/사우나|찜질방|스파(?!게)/g, "sauna"],
  [/(화장품|뷰티)\s*(가게|매장|샵|점)|뷰티|네일(샵)?|피부\s*관리실/g, "goo saihnii salon"],
  [/환전소?/g, "mongo solih"],
  [/ATM|현금\s*(인출기?|지급기)/gi, "atm"],
  [/은행/g, "bank"],
  [/세탁소|빨래방|드라이\s*클리닝/g, "himi tseverlegee"],
  [/수선(집|소)|양복점/g, "oyodol"],
  [/열쇠(집)?/g, "tulhuur"],
  [/우체국/g, "shuudan"],
  [/복사(집|점)?|인쇄소?|사진관/g, "foto huvilah"],
  [/안경(점|원)?/g, "optik"],
  [/트램펄린|트램폴린|방방/g, "batut"],
  [/키즈\s*(카페|놀이\S*)|(어린이|아이)\s*놀이\S*|놀이터|오락실/g, "togloomiin tuv"],
  [/볼링장?/g, "bouling"],
  [/당구장?/g, "billiard"],
  [/테니스(장|\s*코트)?/g, "tennis"],
  [/등산|하이킹|트레킹/g, "hiking"],
  [/클라이밍(장)?|암벽\s*등반/g, "climbing"],
  [/방탈출(\s*카페)?/g, "escape"],
  [/골프장?/g, "golf"],
  [/노래방|가라오케/g, "karaoke"],
  [/수영장?/g, "bassein"],
  [/헬스장?|피트니스|짐\b|요가(원)?|필라테스|체육관|운동할/g, "fitness zaal"],
  [/놀거리|놀\s*(만한\s*)?(곳|데)|즐길\s*거리|레저|놀이\s*공원/g, "zugaa tsengel"],
  [/나이트\s*클럽|클럽/g, "nightclub"],
  [/술집|호프집?|맥주|펍|바(?=\s|$)/g, "baar"],
  [/약국|약\s*(사|살)/g, "emiin san"],
  [/병원|의원|클리닉|의사/g, "emneleg"],
  [/슈퍼(마켓)?|편의점|(?<!스)마트|식료품/g, "supermarket"],
  [/수분\s*크림|크림|로션|세럼|에센스|선크림|스킨케어(\s*제품)?|기초\s*화장품/g, "nuurnii tos"],
  [/화장품|메이크업|립스틱/g, "goo saihni baraa"],
  [/샴푸|헤어케어(\s*제품)?/g, "shampun"],
  [/향수/g, "unerten"],
  [/(세탁\s*)?세제/g, "ugaalgiin nuntag"],
  [/스마트\s*워치/g, "uhaalag tsag"],
  [/우유|요거트|요구르트/g, "suu tarag"],
  [/음식점|식당|맛집|밥|점심|저녁\s*(먹|식사)|아침\s*(먹|식사)|먹을|먹고|음식|레스토랑|만두|버거|고기집|국수/g, "hool"],
  [/피자(집)?/g, "pizza"],
  [/제품|상품/g, "baraa"],
  [/가게|상점|매장|백화점|시장|쇼핑/g, "delguur"],
  [/수리|수선/g, "zasvar"],
  [/거기|그\s*(영화|곳|집|가게|식당)|저기/g, "ter"],
  [
    /(평점|평가|리뷰|후기)(이|가)?\s*(좋|높)[^\s]*|인기\s*(있는|많은)?|제일\s*좋은|가장\s*좋은|맛있는|괜찮은|좋은/g,
    "unelgee sain",
  ],
  [/추천[^\s.]*/g, "sanal bolgo"],
  [/(가장|제일)?\s*가까운|근처(에|의)?|주변(에|의)?|인근/g, "oirhon"],
  [/어디[^\s?]*/g, "haana"],
];

const VOCAB: Record<ForeignLang, Vocab> = { en: EN, ja: JA, zh: ZH, ko: KO };

/** Бүтэн мессеж нь зөвхөн мэндчилгээ/талархал/тусламжийн асуулт бол. Өөр агуулгатай бол ("Hi, tell me about ...") таарахгүй. */
const SMALL_TALK: [RegExp, string][] = [
  [
    /^(hi|hello|hey|hiya|yo|good (morning|afternoon|evening))( there| bot| everyone)?$|^(こんにちは|こんばんは|おはよう(ございます)?|やあ|はじめまして)$|^(你好|您好|嗨|哈喽|早上好|晚上好|下午好)[啊呀]?$|^(안녕(하세요|하십니까)?|하이|반가워요?|반갑습니다)$/,
    "sain uu",
  ],
  [
    /^(thanks?( you)?|thx|ty|cheers|great,? thanks)( so much| very much| a lot)?$|^(どうも)?(ありがとう(ございます|ございました)?|サンキュー)$|^(谢谢|謝謝|多谢|多謝|感谢|感謝)[你您了]?$|^(정말\s*)?(감사합니다|감사해요|고마워요?|고맙습니다|땡큐)$/,
    "bayarlalaa",
  ],
  [
    /^(help|what can you do|who are you|how does (this|it) work)$|^(ヘルプ|何ができ(る|ます)の?か?|あなたは誰(ですか)?|使い方(を教えて(ください)?)?)$|^(帮助|幫助|你(能|会|會|可以)做(什么|什麼)|你是[谁誰]|怎么用|怎麼用)$|^(도움말?|뭐\s*할\s*수\s*있(어|어요|나요)|무엇을\s*할\s*수\s*있(어요|나요|습니까)|누구(세요|야)|사용법)$/,
    "chi hen",
  ],
];

/** Латин эсвэл кириллээр бичсэн газрын нэр ("Sukhbaatar Square", "3-р хороолол"). */
const name = (group: string) => `(?<${group}>[A-Za-zÀ-ɏА-Яа-яЁёӨөҮү0-9][A-Za-zÀ-ɏА-Яа-яЁёӨөҮү0-9 .'-]*?)`;
/** Байршлын нэр биш латин үгс ("ATM近く", "24..."). */
const NOT_NAME = /^(atm|pc|gs ?25|cu|ktv|gym|cafe|bar|tv|wifi|review|\d+)$/i;

const CJK_LOCATION: Record<Exclude<ForeignLang, "en">, RegExp> = {
  ja: new RegExp(`${name("a")}\\s*(の?(近く|付近|周辺|そば|あたり|辺り|前)|に(いま|いる|居)[^\\s。]*)`),
  zh: new RegExp(
    `${name("a")}\\s*(附近|旁[边邊]|周[边邊]|一[带帶]|[这這那][里裡边邊])|(?:我在|位于)\\s*${name("b")}(?=$|[^A-Za-zА-Яа-яЁёӨөҮү0-9 .'-])`,
  ),
  ko: new RegExp(
    `${name("a")}\\s*((의\\s*)?(근처|주변|부근|인근|옆|쪽|앞)[^\\s]*(\\s*있[^\\s]*)?|에\\s*(있|왔)[^\\s]*)`,
  ),
};

const EN_I_AM =
  /\b(?:i'?m|i am|we'?re|we are|my location is)(?: now| currently| right now)?(?: (?:at|in|near|around|by|on|close to|next to))?(?: the)? +(.+)$/i;
const EN_NEAR = /\b(?:near|around|close to|next to|nearby)(?: to)?(?: the)? +(.+)$/i;
// "in the morning", "at night"-ыг газар гэж андуурахгүй: in/at-ын ард том үсэг эсвэл тоо шаардана.
const EN_IN = /\b(?:[Ii]n|[Aa]t|[Bb]y)(?: the)? +([A-ZА-ЯЁӨҮ0-9].*)$/;
const EN_NOT_PLACE =
  /^(me|here|my|us|you|this|that|where|a|an|now|need|love|looking|trying|searching|hungry|thirsty|bored|tired|not|new|going|so|very|just|from|mongolia|ulaan ?baatar|ub|town|(the )?city|24)\b/i;

/** Англи мессежээс газрын нэр: "coffee near Sukhbaatar Square?" → "Sukhbaatar Square". */
function englishPlace(text: string): { name: string; rest: string } | null {
  for (const re of [EN_I_AM, EN_NEAR, EN_IN]) {
    const m = re.exec(text);
    if (!m) continue;
    const name = m[1]!
      .split(/[,;:?!]|\.(?:\s|$)|\s(?:and|that|which|with|for|open|now|please|is|are|looking|where|can|what)\b/i)[0]!
      .trim();
    if (!name || EN_NOT_PLACE.test(name) || name.split(/\s+/).length > 5) continue;
    return { name, rest: text.replace(name, " ").replace(/\bnear\b|\bi'?m\b/gi, " ") };
  }
  return null;
}

function cjkPlace(text: string, lang: Exclude<ForeignLang, "en">): { name: string; rest: string } | null {
  const m = CJK_LOCATION[lang].exec(text);
  const found = (m?.groups?.a ?? m?.groups?.b)?.trim();
  if (!m || !found || NOT_NAME.test(found)) return null;
  return { name: found, rest: text.replace(m[0], " ") };
}

export interface ForeignReading {
  /** Дүрмүүдэд өгөх монгол skeleton текст. Юу ч танигдаагүй бол эх текст. */
  canonical: string;
  /** Богино, энгийн асуулт эсэх (урт бол Claude-ээр). */
  short: boolean;
}

/** Хэдэн үг/тэмдэгт хүртэл "богино" вэ. Хятад, япон, солонгост зай найдваргүй тул тэмдэгтээр. */
const SHORT_WORDS = 10;
const SHORT_CHARS = 22;
const isShort = (text: string, lang: ForeignLang) =>
  lang === "en" ? text.split(/\s+/).length <= SHORT_WORDS : text.replace(/\s/g, "").length <= SHORT_CHARS;

/** Латинаар бичсэн монгол өгүүлбэр ("kofe shop oirhon"): англи үгийн санд оруулахгүй, монгол дүрмээр уншина. */
const LATIN_MONGOLIAN =
  /\b(haana|baina|bna|bn|baigaa|bga|oirhon|oir|gazar|gazruud|delguur|hool|hoolnii|yamar|nadad|uu|ve|yu|sain|emiin|shatahuun|orchim|heregtei|tsag|tsagiin|avah|yaj|barah?aa?|sanal)\b/i;

/** "Sky Department Store": бүх үг нь том үсэг/тоогоор эхэлсэн 2-5 үг. */
const LOOKS_LIKE_NAME = /^(?:[A-ZА-ЯЁӨҮ0-9][^\s?]*)(?:\s+[A-ZА-ЯЁӨҮ0-9][^\s?]*){1,4}$/;

/** `askedWhere`: бот дөнгөж "хаана байна" гэж асуусан бол нэр шиг хариуг ("Sky Department Store") байршил гэж уншина. */
export function readForeign(text: string, lang: ForeignLang, askedWhere = false): ForeignReading {
  const plain = text.normalize("NFKC").replace(/[‘’]/g, "'").trim();
  const bare = plain.toLowerCase().replace(/[\s!！?？.。~～,，、]+$/u, "");
  const talk = SMALL_TALK.find(([re]) => re.test(bare));
  if (talk) return { canonical: talk[1], short: true };

  // Япон, хятад, солонгос хэл сонгосон хүн латинаар бичвэл англи гэж үзнэ.
  const vocab = lang !== "en" && !hasCjk(plain) ? "en" : lang;
  if (vocab === "en" && LATIN_MONGOLIAN.test(plain)) return { canonical: plain, short: isShort(plain, "en") };
  const short = isShort(plain, vocab);
  if (askedWhere && LOOKS_LIKE_NAME.test(plain)) return { canonical: `${plain} orchim`, short };

  // Эхлээд газрын нэр: доторх үг ("State Department Store") ангилал болж хувирахгүй.
  const place = vocab === "en" ? englishPlace(plain) : cjkPlace(plain, vocab);
  let rest = place ? place.rest : plain;
  if (vocab === "en") rest = rest.toLowerCase();
  const found: string[] = [];
  for (const [re, canon] of VOCAB[vocab]) {
    const next = rest.replace(re, " ");
    if (next !== rest) found.push(canon);
    rest = next;
  }
  if (place) {
    const name = place.name.replace(/\bmicro ?-?district\b/i, "horoolol");
    // Газрын нэртэй бол "oirhon", "haana" нь тэр газрыг л хэлсэн үг: хэрэглэгчийн ойролцоо гэсэн үг биш.
    return { canonical: [name, "orchim", ...found.filter((w) => w !== "oirhon" && w !== "haana")].join(" "), short };
  }
  if (!found.length) return { canonical: plain, short };
  // Хятад, япон, солонгос текст доторх латин үг (GS25, iPhone) утгатай; англид үлдсэн үг санамсаргүй таарч болно.
  const names = vocab === "en" ? "" : rest.replace(/[^A-Za-zА-Яа-яЁёӨөҮү0-9 ]/g, " ");
  return { canonical: `${found.join(" ")} ${names}`.replace(/\s+/g, " ").trim(), short };
}

/** Хятад, япон, солонгос үсэгтэй текстийг эгшгийн дүрмээр "утгагүй" гэж үзэж болохгүй (skeleton нь хоосон болдог). */
export const hasCjk = (text: string) =>
  /[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u3400-\u9fff\uac00-\ud7af]/.test(text);
