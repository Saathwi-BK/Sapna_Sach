export const VALID_ORDER_STATUSES = [
  'Placed',
  'Accepted',
  'Preparing',
  'Ready',
  'Delivered',
  'Cancelled',
];

const REPLY_TEMPLATES = {
  en: [
    'Yes, available! Freshly made to order.',
    'Price is ₹{{price}} for this item.',
    'Can you share your area & preferred time?',
  ],
  hi: [
    'जी हाँ, उपलब्ध है! ताज़ा बनाकर देंगे।',
    'इसकी कीमत ₹{{price}} है।',
    'कृपया अपना इलाका और समय बताएं?',
  ],
  ta: [
    'ஆம், கிடைக்கும்! புதிதாகத் தயாரித்து தருவோம்.',
    'இதன் விலை ₹{{price}} மட்டுமே.',
    'உங்கள் பகுதி மற்றும் நேரத்தை சொல்லுங்கள்?',
  ],
  bn: [
    'হ্যাঁ, পাওয়া যাবে! একদম তাজা বানিয়ে দেব।',
    'এই পণ্যটির দাম ₹{{price}}।',
    'আপনার এলাকা ও সময় একটু জানাবেন?',
  ],
};

export function createStore() {
  const orders = new Map();
  const savedByBuyer = new Map(); // buyerId -> Set<sellerId>
  const reviews = [];

  return {
    orders,
    savedByBuyer,
    reviews,
  };
}

export function buildReplySuggestions({
  lastMessages = [],
  sellerLanguage = 'en',
  listingContext = {},
}) {
  const lang = REPLY_TEMPLATES[sellerLanguage] ? sellerLanguage : 'en';
  const price = listingContext?.price ?? 650;
  const lastText = String(lastMessages[lastMessages.length - 1]?.originalText || '').toLowerCase();

  let list = REPLY_TEMPLATES[lang].map((line) =>
    line.replaceAll('{{price}}', String(price)).slice(0, 60)
  );

  if (lastText.includes('price') || lastText.includes('कीमत') || lastText.includes('விலை')) {
    list = [list[1], list[0], list[2]];
  }
  return list.slice(0, 3);
}

export function buildTodayTasks({ hasShop = true, unreadCount = 2 } = {}) {
  const tasks = [
    {
      key: 'reply-messages',
      route: '/chat',
      titleKey: 'today.replyMessages',
      title: `Reply to ${unreadCount} buyer message(s)`,
      done: false,
    },
    {
      key: 'festival-offer',
      route: '/me/ads/festival',
      titleKey: 'today.festivalOffer',
      title: 'Post your festival offer poster',
      done: false,
    },
    hasShop
      ? {
          key: 'share-qr',
          route: '/me/share',
          titleKey: 'today.shareShopQr',
          title: 'Share your shop QR card on WhatsApp',
          done: false,
        }
      : {
          key: 'add-photo',
          route: '/onboarding/shop',
          titleKey: 'today.addBestPhoto',
          title: 'Add a bright photo of your best item',
          done: false,
        },
  ];
  return tasks.slice(0, 3);
}
