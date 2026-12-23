import type { ChatMessages } from "./mn.js";

export const en: ChatMessages = {
  category: {
    food: "restaurants",
    cafe: "coffee shops",
    fuel: "gas stations",
    beauty: "beauty shops and salons",
    cinema: "cinemas",
    shop: "shops",
    pharmacy: "pharmacies",
    gym: "gyms",
    bar: "bars and pubs",
    health: "hospitals and clinics",
    auto: "car services",
    bank: "banks and ATMs",
    service: "local services",
    game: "PC gaming cafes",
    karaoke: "karaoke places",
    leisure: "fun things to do",
  },
  anyPlace: "places",
  product: {
    cosmetics: "cosmetics",
    skincare: "skincare products",
    haircare: "hair care products",
    perfume: "perfumes",
    household: "household products",
    electronics: "electronics",
    food: "groceries",
    other: "products",
  },
  gate: {
    too_long: (max) => `That message is too long. Please keep it under ${max} characters.`,
    profanity: "Let's keep it friendly 🙏 Tell me what you're looking for and I'll help.",
    gibberish: 'Sorry, I didn\'t get that 🙂 Try "Nearest gas station" or "Top-rated restaurants".',
    greeting:
      "Hi there! 👋 What are you looking for? I can suggest nearby food, coffee, fuel, beauty, cinemas and more.",
    thanks: "You're welcome! 😊 If you visit a place, a short review really helps others.",
    help: 'I suggest nearby places based on real reviews. Try "Coffee shop nearby", "Where can I get gas?" or "Restaurants with good reviews".',
  },
  emergency: {
    medical: (n) =>
      `🚑 If you need urgent medical help, call ${n} now (ambulance, free). If someone's life is in danger, don't wait.\n\nThe operator may speak only Mongolian. If you can, ask someone nearby to call for you, or show or read this: "Түргэн тусламж хэрэгтэй байна." (Türgen tuslamj heregtei baina: we need an ambulance.)`,
    fire: (fire, medical) =>
      `🔥 If there is a fire, get everyone out, move to a safe place and call ${fire} right away. If anyone is hurt, call ${medical}.\n\nThe operator may speak only Mongolian. If you can, ask someone nearby to call for you, or show or read this: "Гал гарсан байна." (Gal garsan baina: there is a fire.)`,
    crisis: (crisis, medical) =>
      `It sounds like you're going through something really hard right now. You are not alone. You can call ${crisis} at any hour to talk with a counselor. If you might hurt yourself right now, call ${medical}. Please tell someone you trust and ask them to stay with you.\n\nThese lines may answer only in Mongolian. Someone near you can help you call, and findahelpline.com lists lines in other countries and languages.`,
    majorHospitals: (n) => `Major hospitals near you (ask ${n} whether they have an emergency department):`,
    hospitals: (n) => `Hospitals near you (ask ${n} whether they take emergencies):`,
  },
  places: {
    none: (label) => `I couldn't find any ${label} nearby 😕 We're still adding places.`,
    noExact: (label) => `I couldn't find an exact match nearby 😕 Closest ${label}:`,
    topRated: (label) => `Top-rated ${label} near you:`,
    noRated: (label) => `No ${label} near you has reviews yet, so here are the closest ones:`,
    nearest: (label) => `Closest ${label} to you:`,
    askReview: "If you've been to any of these, leave a review. It really helps others 🙌",
    unverifiedNote:
      'Places marked "Not verified" may have closed: we have no recent sign that they are open. Please call before you go 📞',
    repairWhat:
      'What do you need repaired? For example: "Car repair", "Phone repair", "Computer repair", "Shoe repair", "Tire repair".',
    none24: (label) =>
      `We don't have any 24-hour ${label} nearby in our data 😕 Opening hours are recorded for only a few places. If you know one, mention it in a review.`,
    nearestCheckHours: (label) => `Closest ${label} (check the opening hours first):`,
    open24: (label) => `🌙 ${label.charAt(0).toUpperCase()}${label.slice(1)} near you that are open 24 hours:`,
    open24Source:
      'Hours come from OpenStreetMap. "Usually 24h" marks chains such as GS25 and CU, where some branches may keep different hours.',
    outsideCity:
      "You seem to be outside Ulaanbaatar. We only cover Ulaanbaatar for now, so I searched from the city center.\n\n",
  },
  location: {
    askMark: "where you are",
    askWhere:
      'Tell me where you are (for example "I\'m near Sukhbaatar Square" or "I\'m in 1st khoroolol"), or set your location with the buttons below.',
    sorry: (ask) => `Sorry about that! ${ask}`,
    searchFrom: (label) => `Searching around ${label}.`,
    whatNext: "What are you looking for? For example: food, coffee, fuel, a pharmacy.",
    unknown: (phrase) =>
      `I couldn't find a place called "${phrase}" 😕 Try a nearby neighborhood, market, bus stop or large store, or set your location with the buttons below.`,
    district: (label) =>
      `${label} is a large district, so I'm not sure which part to search. Tell me where you are more exactly (a neighborhood, market or bus stop, for example "13th khoroolol"), or use the buttons below.`,
    choose: "I found several matches. Which one is it?",
    hintMark: "💡 Type your location",
    hint: "💡 Type your location (for example \"I'm near Sukhbaatar Square\") and I'll search right around there.",
  },
  products: {
    howto: [
      "Reviewing a product is easy:",
      '1) Tap "⭐ Review a product" below.',
      '2) Enter the product name (for example "Nivea Soft"), brand and category. If it has been added before, we\'ll find it for you.',
      "3) Give it 1 to 5 stars and add a comment if you like.",
      '4) Choose to post under your name or as "Anonymous", tick the consent box and tap "Post".',
    ].join("\n"),
    none: (label) =>
      `Our users haven't reviewed any ${label} yet 😕 If you've used one, your review would really help others.`,
    rated: (label) => `${label.charAt(0).toUpperCase()}${label.slice(1)} rated by our users:`,
    askReview: "If you've used any of these, leave a review 🙌",
  },
  noLlm:
    'Right now I can answer questions about nearby places and products. Try "Restaurants nearby", "Where can I get gas?", "Recommend cosmetics" or "Review a product".',
  dailyLimit:
    "You've reached today's limit for smart answers. I can still answer simple questions about nearby places.",
  refused: "Sorry, I can't answer that one.",
  failed: "Sorry, something went wrong. Please try again.",
};
