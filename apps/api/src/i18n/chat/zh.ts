import type { ChatMessages } from "./mn.js";

export const zh: ChatMessages = {
  category: {
    food: "餐厅",
    cafe: "咖啡店",
    fuel: "加油站",
    beauty: "美容店",
    cinema: "电影院",
    shop: "商店",
    pharmacy: "药店",
    gym: "健身房",
    bar: "酒吧",
    health: "医院和诊所",
    auto: "汽车服务",
    bank: "银行和ATM",
    service: "生活服务",
    game: "网吧",
    karaoke: "KTV",
    leisure: "休闲娱乐场所",
  },
  anyPlace: "地点",
  product: {
    cosmetics: "化妆品",
    skincare: "护肤品",
    haircare: "护发产品",
    perfume: "香水",
    household: "家居用品",
    electronics: "电子产品",
    food: "食品",
    other: "商品",
  },
  gate: {
    too_long: (max) => `消息太长了，请控制在${max}个字符以内。`,
    profanity: "请文明用语 🙏 告诉我你在找什么，我来帮你。",
    gibberish: "抱歉，我没看懂 🙂 可以试试“附近的加油站”或“评价高的餐厅”。",
    greeting: "你好！👋 想找什么？我可以推荐附近的餐厅、咖啡店、加油站、美容店、电影院等。",
    thanks: "不客气！😊 去过之后写条点评，会对其他人很有帮助。",
    help: "我会根据真实点评推荐附近的地点。例如：“附近的咖啡店”“哪里可以加油？”“评价高的餐厅”。",
  },
  emergency: {
    medical: (n) =>
      `🚑 如果需要紧急医疗救助，请立即拨打${n}（救护车，免费）。如有生命危险，请不要等待，马上拨打。\n\n接线员可能只会说蒙古语。如果可以，请身边的人帮你打电话，或者出示、念出这句话：“Түргэн тусламж хэрэгтэй байна.”（Türgen tuslamj heregtei baina，意思是“需要救护车”）`,
    fire: (fire, medical) =>
      `🔥 如果发生火灾，请让所有人撤离，到安全的地方后立即拨打${fire}。如有人受伤，请拨打${medical}。\n\n接线员可能只会说蒙古语。如果可以，请身边的人帮你打电话，或者出示、念出这句话：“Гал гарсан байна.”（Gal garsan baina，意思是“着火了”）`,
    crisis: (crisis, medical) =>
      `听起来你现在真的很难受。你不是一个人。你可以随时拨打${crisis}，24小时都能与心理咨询师通话。如果你现在有伤害自己的危险，请拨打${medical}。请告诉一个你信任的人，让对方陪在你身边。\n\n这些热线可能只提供蒙古语服务，可以请身边的人帮你拨打。在 findahelpline.com 上可以找到其他国家和语言的求助热线。`,
    majorHospitals: (n) => `附近的大型医院（是否有急诊请向${n}确认）：`,
    hospitals: (n) => `附近的医院（是否接收急诊请向${n}确认）：`,
  },
  places: {
    none: (label) => `附近没有找到${label} 😕 地点信息还在不断补充中。`,
    noExact: (label) => `附近没有找到完全符合的地点 😕 附近的${label}：`,
    topRated: (label) => `你附近评价高的${label}：`,
    noRated: (label) => `你附近的${label}还没有点评，先为你显示最近的：`,
    nearest: (label) => `离你最近的${label}：`,
    askReview: "如果你去过其中的地点，欢迎写条点评，会对其他人很有帮助 🙌",
    unverifiedNote: '标有"未核实"的地点近期没有营业的迹象，可能已关闭。出发前请先打电话确认 📞',
    repairWhat: "需要修什么？例如：“修车”“修手机”“修电脑”“修鞋”“补胎”。",
    none24: (label) =>
      `我们的数据里附近没有24小时营业的${label} 😕 目前登记了营业时间的地点还不多。如果你知道，欢迎在点评里告诉大家。`,
    nearestCheckHours: (label) => `最近的${label}（请先确认营业时间）：`,
    open24: (label) => `🌙 你附近24小时营业的${label}：`,
    open24Source: "营业时间来自OpenStreetMap。“通常24小时”指GS25、CU等连锁店，部分分店的时间可能不同。",
    outsideCity: "你似乎不在乌兰巴托。目前只有乌兰巴托的地点，所以我从市中心开始搜索。\n\n",
  },
  location: {
    askMark: "你现在的位置",
    askWhere:
      "请输入你现在的位置（例如：“我在Sukhbaatar Square附近”），或用下面的按钮设置位置。地名请用拉丁字母或西里尔字母输入。",
    sorry: (ask) => `抱歉！${ask}`,
    searchFrom: (label) => `在${label}附近搜索。`,
    whatNext: "想找什么？例如：餐厅、咖啡、加油站、药店。",
    unknown: (phrase) =>
      `没有找到“${phrase}” 😕 请用拉丁字母或西里尔字母输入附近的小区、市场、公交站或大型商店的名称，或用下面的按钮设置位置。`,
    district: (label) =>
      `${label}区比较大，我不确定该搜索哪一带。请更具体地输入你现在的位置（小区、市场、公交站等），或使用下面的按钮。`,
    choose: "找到了几个匹配的地点，是哪一个？",
    hintMark: "💡 输入地名",
    hint: "💡 输入地名（例如“我在Sukhbaatar Square附近”），我就会在那一带搜索。",
  },
  products: {
    howto: [
      "给商品写点评很简单：",
      "1) 点击下面的“⭐ 点评商品”。",
      "2) 填写商品名称（例如“Nivea Soft”）、品牌和类别。已添加过的商品会自动找到。",
      "3) 打1到5星，也可以写几句感受。",
      "4) 选择实名或以“匿名用户”发布，勾选同意保存，然后点击“发布”。",
    ].join("\n"),
    none: (label) => `目前还没有用户点评过${label} 😕 如果你用过，写条点评会对其他人很有帮助。`,
    rated: (label) => `用户评价高的${label}：`,
    askReview: "如果你用过，欢迎写条点评 🙌",
  },
  noLlm: "目前我可以回答附近地点和商品的问题。例如：“附近的餐厅”“哪里可以加油？”“推荐化妆品”“点评商品”。",
  dailyLimit: "今天的智能回答次数已用完。关于附近地点的简单问题我仍然可以回答。",
  refused: "抱歉，这个问题我无法回答。",
  failed: "抱歉，出错了，请重试。",
};
