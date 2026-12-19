/**
 * Lightweight client-side AI & multilingual translation helper.
 * Mirrors the exact contract of Vercel serverless functions (/api/*) so it works
 * seamlessly offline/in hackathon demo without exposing any API keys.
 */

const PHRASE_TRANSLATIONS = {
  hi: {
    en: 'Yes, I can deliver fresh by Saturday evening. Please send your offer!',
    ta: 'ஆம், சனிக்கிழமை மாலைக்குள் புதியதாகத் தர முடியும். உங்கள் விலையை அனுப்புங்கள்!',
    bn: 'হ্যাঁ, শনিবার সন্ধ্যার মধ্যে তাজা দিতে পারব। অনুগ্রহ করে অফার পাঠান!',
  },
  ta: {
    en: 'Namaste! Can you make it less sweet and write Happy Birthday in Tamil?',
    hi: 'नमस्ते! क्या आप इसे कम मीठा बना सकती हैं और ऊपर जन्मदिन की बधाई लिख देंगी?',
    bn: 'নমস্কার! মিষ্টি কি একটু কম রাখা যাবে আর ওপরে জন্মদিনের শুভেচ্ছা লেখা যাবে?',
  },
  bn: {
    en: 'Sure! I will prepare it fresh and share a photo before dispatch.',
    hi: 'ज़रूर! मैं ताज़ा बनाऊँगी और भेजने से पहले फोटो शेयर करूँगी।',
    ta: 'நிச்சயம்! புதியதாகத் தயாரித்து அனுப்பும் முன் புகைப்படம் அனுப்புகிறேன்.',
  },
  en: {
    hi: 'Thank you! Looking forward to your order.',
    ta: 'நன்றி! உங்கள் ஆர்டருக்கு ஆவலுடன் காத்திருக்கிறேன்.',
    bn: 'ধন্যবাদ! আপনার অর্ডারের অপেক্ষায় রইলাম।',
  },
};

const LANG_PREFIX = {
  en: '',
  hi: '[हिंदी अनुवाद] ',
  ta: '[தமிழ் மொழிபெயர்ப்பு] ',
  bn: '[বাংলা অনুবাদ] ',
  kn: '[ಕನ್ನಡ ಅನುವಾದ] ',
};

export function detectCustomNeed(text) {
  const lower = text.toLowerCase();
  return (
    lower.includes('allergy') ||
    lower.includes('vegan') ||
    lower.includes('sugar-free') ||
    lower.includes('sugar free') ||
    lower.includes('less sweet') ||
    lower.includes('urgent') ||
    lower.includes('custom') ||
    lower.includes('कम मीठा') ||
    lower.includes('सस्ते') ||
    lower.includes('சர்க்கரை')
  );
}

export async function translateMessageText(text, fromLang, targetLangs = ['en', 'hi', 'ta', 'bn', 'kn']) {
  await new Promise((r) => setTimeout(r, 420));
  const translations = { [fromLang]: text };
  const lower = text.toLowerCase();

  for (const lang of targetLangs) {
    if (lang === fromLang) continue;
    if (lower.includes('cake') || lower.includes('केक') || lower.includes('கேக்') || lower.includes('ಕೇಕ್')) {
      const map = {
        en: `About the eggless cake: "${text}"`,
        hi: `एगलेस केक के बारे में: "${text}"`,
        ta: `முட்டையில்லாத கேக் குறித்து: "${text}"`,
        bn: `এगলেস কেক সম্পর্কে: "${text}"`,
        kn: `ಮೊಟ್ಟೆರಹಿತ ಕೇಕ್ ಬಗ್ಗೆ: "${text}"`,
      };
      translations[lang] = map[lang] || text;
    } else if (lower.includes('900') || lower.includes('950') || lower.includes('price') || lower.includes('कीमत') || lower.includes('ಬೆಲೆ')) {
      const map = {
        en: `Regarding price / offer: "${text}"`,
        hi: `कीमत / ऑफर के बारे में: "${text}"`,
        ta: `விலை / சலுகை குறித்து: "${text}"`,
        bn: `দাম / অফার সম্পর্কে: "${text}"`,
        kn: `ಬೆಲೆ / ಆಫರ್ ಬಗ್ಗೆ: "${text}"`,
      };
      translations[lang] = map[lang] || text;
    } else {
      const canned = PHRASE_TRANSLATIONS[fromLang]?.[lang];
      translations[lang] = canned && text.length < 18 ? canned : `${LANG_PREFIX[lang] || ''}${text}`;
    }
  }
  return translations;
}

export async function analyzeListingInput({ text = '', hasPhoto = false, lang = 'en', city = 'Chennai' }) {
  await new Promise((r) => setTimeout(r, 900));
  const lower = `${text} ${hasPhoto ? 'cake' : ''}`.toLowerCase();

  if (lower.includes('pickle') || lower.includes('अचार') || lower.includes('ஊறுகாய்') || lower.includes('আচার')) {
    return {
      title: lang === 'ta' ? 'வீட்டு மாங்காய் ஊறுகாய் (500g)' : lang === 'hi' ? 'घर का बना आम का अचार (500g)' : 'Homemade Mango Avakai Pickle (500g)',
      category: 'Pickles & Snacks',
      price: 260,
      description: 'Sun-cured raw mango pickle made with pure sesame oil and home-roasted spices. Zero preservatives.',
      city,
      language: lang,
    };
  }

  if (lower.includes('saree') || lower.includes('blouse') || lower.includes('stitch') || lower.includes('सिलाई') || lower.includes('சேலை')) {
    return {
      title: lang === 'ta' ? 'கைத்தறி பருத்தி சேலை & தையல்' : lang === 'hi' ? 'हैंडलूम कॉटन साड़ी और सिलाई' : 'Handloom Cotton Saree & Custom Stitching',
      category: 'Sarees & Tailoring',
      price: 1550,
      description: 'Soft breathable cotton handloom weave with neat finishing and custom blouse tailoring.',
      city,
      language: lang,
    };
  }

  if (lower.includes('wood') || lower.includes('carpenter') || lower.includes('बढ़ई')) {
    return {
      title: 'Handcrafted Neem Wood Spice Box',
      category: 'Handicrafts',
      price: 680,
      description: 'Durable solid wood masala box finished with food-safe beeswax polish.',
      city,
      language: lang,
    };
  }

  return {
    title:
      lang === 'ta'
        ? 'முட்டையில்லாத வீட்டு வெண்ணிலா கேக் (1 கிலோ)'
        : lang === 'hi'
        ? 'घर का बना एगलेस वेनिला केक (1 किलो)'
        : lang === 'bn'
        ? 'ঘরে তৈরি এগলেস ভ্যানিলা কেক (১ কেজি)'
        : 'Homemade Eggless Vanilla Berry Cake (1 kg)',
    category: 'Bakery & Cakes',
    price: 650,
    description:
      lang === 'ta'
        ? 'பிறந்தநாள் மற்றும் குடும்ப விழாக்களுக்கு புதியதாகத் தயாரிக்கப்பட்ட 100% முட்டையில்லாத கேக்.'
        : lang === 'hi'
        ? 'जन्मदिन और पारिवारिक समारोह के लिए ताज़ा बना 100% एगलेस स्पंज केक।'
        : 'Freshly baked 100% eggless sponge cake with light cream, made to order in your neighbourhood.',
    city,
    language: lang,
  };
}

export async function extractBuyerNeed(text, fallbackCity = 'Chennai', lang = 'hi') {
  await new Promise((r) => setTimeout(r, 600));
  const lower = text.toLowerCase();

  let item = '';
  if (lower.includes('cake') || lower.includes('केक')) item = 'Cake';
  else if (lower.includes('pickle') || lower.includes('अचार') || lower.includes('ஊறுகாய்')) item = 'Homemade Pickles';
  else if (lower.includes('saree') || lower.includes('blouse') || lower.includes('साड़ी')) item = 'Saree & Tailoring';
  else if (lower.includes('decor') || lower.includes('wedding') || lower.includes('शादी')) item = 'Event Decoration';

  const qtyMatch = text.match(/(\d+)\s*(people|guests|kg|boxes|jars|लोग|பேர்|জন)?/i);
  const qty = qtyMatch ? qtyMatch[0].trim() : '';

  let date = '';
  if (lower.includes('saturday') || lower.includes('शनिवार')) date = 'Saturday';
  else if (lower.includes('sunday') || lower.includes('रविवार')) date = 'Sunday';
  else if (lower.includes('friday') || lower.includes('शुक्रवार')) date = 'Friday';
  else if (lower.includes('tomorrow') || lower.includes('कल')) date = 'Tomorrow';

  const budgetMatch = text.match(/₹?\s*(\d{3,5})/);
  const budget = budgetMatch ? `₹${budgetMatch[1]}` : '';

  return {
    item,
    qty,
    date,
    budget,
    city: fallbackCity,
    language: lang,
  };
}

export async function generateAdAssets(listing, shop, adLang = 'ta', festivalOffer = '') {
  await new Promise((r) => setTimeout(r, 500));
  const price = listing?.price || 650;
  const title = listing?.title || 'Homemade Cake';
  const shopName = shop?.shopName || 'Lakshmi Home Bakes';
  const city = listing?.city || shop?.city || 'Chennai';
  const extra = festivalOffer ? `\n🎁 ${festivalOffer}` : '';

  const whatsappByLang = {
    ta: `🌸 *${shopName}* (${city})\n✨ *${title}*\n💰 விலை: ₹${price} மட்டுமே!${extra}\n\nவீட்டுச் சுவையில் சுத்தமாகத் தயாரிக்கப்பட்டது.\n📲 ஆர்டர் செய்ய உடனே பதில் அனுப்புங்கள்!`,
    hi: `🌸 *${shopName}* (${city})\n✨ *${title}*\n💰 कीमत: सिर्फ ₹${price}!${extra}\n\nघर जैसा शुद्ध स्वाद, ताज़ा तैयार किया गया।\n📲 ऑर्डर के लिए अभी मैसेज करें!`,
    bn: `🌸 *${shopName}* (${city})\n✨ *${title}*\n💰 দাম: মাত্র ₹${price}!${extra}\n\nঘরোয়া স্বাদে একদম তাজা ও স্বাস্থ্যকর।\n📲 অর্ডার করতে এখনই মেসেজ করুন!`,
    kn: `🌸 *${shopName}* (${city})\n✨ *${title}*\n💰 ಬೆಲೆ: ಕೇವಲ ₹${price}!${extra}\n\nನಿಮ್ಮ ಬಡಾವಣೆಯಲ್ಲೇ ಕಾಳಜಿಯಿಂದ ತಾಜಾ ಕೈಯಿಂದ ಮಾಡಿದ್ದು.\n📲 ಈಗಲೇ ಸಂದೇಶ ಕಳುಹಿಸಿ ಬುಕ್ ಮಾಡಿ!`,
    en: `🌸 *${shopName}* (${city})\n✨ *${title}*\n💰 Price: ₹${price} only!${extra}\n\nFreshly handmade in your neighbourhood with care.\n📲 Message now to book yours!`,
  };

  const captionByLang = {
    ta: `உங்கள் குடும்ப விழாக்களுக்கு சுத்தமான வீட்டு ${title} ❤️ இங்கே ${city}-ல் ₹${price} முதல்! #SapneSach #HomeBusiness #MadeIn${city} #WomenEntrepreneurs`,
    hi: `आपके हर खास मौके के लिए घर की बनी ${title} ❤️ ${city} में सिर्फ ₹${price} में! #SapneSach #VocalForLocal #HomeBusiness #${city}`,
    bn: `আপনার পরিবারের বিশেষ দিনের জন্য ঘরোয়া ${title} ❤️ ${city}-তে মাত্র ₹${price}! #SapneSach #HomeBusiness #HandmadeIndia`,
    kn: `${city} ನಲ್ಲಿರುವ ${shopName} ನಿಂದ ತಾಜಾ, ಕೈಯಿಂದ ಮಾಡಿದ ${title} ❤️ ಕೇವಲ ₹${price} ರಿಂದ! #SapneSach #SupportLocal #SmallBusinessIndia`,
    en: `Fresh, handmade ${title} right from ${shopName} in ${city} ❤️ Starting at ₹${price}! #SapneSach #SupportLocal #SmallBusinessIndia`,
  };

  const reelByLang = {
    ta: `0-3 விநாடி: பொருளை நெருக்கமாகக் காட்டி "வீட்டில் செய்த ${title} வேண்டுமா?" என்று சொல்லுங்கள்.\n3-8 விநாடி: தயாரிக்கும் காட்சியைக் காட்டுங்கள்.\n8-15 விநாடி: விலையைச் சொல்லி (₹${price}) "Sapne Sach இணைப்பில் ஆர்டர் செய்யுங்கள்!" என்று முடியுங்கள்.`,
    hi: `0-3 सेकंड: उत्पाद पास से दिखाकर बोलें — "क्या आपको घर जैसा शुद्ध ${title} चाहिए?"\n3-8 सेकंड: बनाते हुए 2 छोटे क्लिप दिखाएं।\n8-15 सेकंड: कीमत बताएं (₹${price}) और बोलें — "मेरे Sapne Sach लिंक से ऑर्डर करें!"`,
    bn: `০-৩ সেকেন্ড: পণ্যের ক্লোজ-আপ দেখিয়ে বলুন — "ঘরে তৈরি তাজা ${title} চাই?"\n৩-৮ সেকেন্ড: তৈরির ছোট ভিডিও দেখান।\n৮-১৫ সেকেন্ড: দাম (₹${price}) বলে আমার Sapne Sach শপ লিংকে অর্ডার করতে বলুন।`,
    kn: `0-3 ಸೆಕೆಂಡು: ಬೆಳಕಿನಲ್ಲಿ ನಿಮ್ಮ ${title} ತೋರಿಸಿ "ತಾಜಾ ಮನೆಯ ಗುಣಮಟ್ಟ ಬೇಕೆ?" ಎಂದು ಕೇಳಿ\n3-8 ಸೆಕೆಂಡು: ತಯಾರಿಕೆ ಮತ್ತು ಪ್ಯಾಕಿಂಗ್‌ನ 2 ಚಿಕ್ಕ ದೃಶ್ಯ ತೋರಿಸಿ.\n8-15 ಸೆಕೆಂಡು: ಬೆಲೆ (₹${price}) ಹೇಳಿ, ನಿಮ್ಮ ಸಪ್ನೆ ಸಚ್ ಅಂಗಡಿ ಲಿಂಕ್ ತೋರಿಸಿ!`,
    en: `0-3s: Hold up your ${title} in bright daylight and ask "Looking for fresh homemade quality?"\n3-8s: Show 2 quick clips of making & packing.\n8-15s: Share the price (₹${price}) and point to your Sapne Sach shop link!`,
  };

  return {
    whatsapp: whatsappByLang[adLang] || whatsappByLang.en,
    caption: captionByLang[adLang] || captionByLang.en,
    reel: reelByLang[adLang] || reelByLang.en,
    headline: festivalOffer || title,
  };
}

export async function generateHelperReply(question, lang = 'en') {
  await new Promise((r) => setTimeout(r, 450));
  const q = question.toLowerCase();

  if (q.includes('price') || q.includes('cake') || q.includes('कीमत') || q.includes('விலை') || q.includes('দাম')) {
    return {
      text:
        lang === 'hi'
          ? 'अच्छा सवाल! सामग्री + बिजली/गैस + पैकिंग की लागत जोड़ें, फिर अपने समय और 20-30% मुनाफे को जोड़ें। पास के होम बेकर 1 किलो एगलेस केक ₹550–₹850 में बेचते हैं (यह एक अनुमान है)।'
          : lang === 'ta'
          ? 'நல்ல கேள்வி! மூலப்பொருள் + சமையல் எரிவாயு + பேக்கிங் செலவைக் கூட்டி, உங்கள் உழைப்பு மற்றும் 25% லாபத்தைச் சேர்க்கவும். அருகிலுள்ள வீட்டு பேக்கர்கள் 1 கிலோ ₹550–₹850-க்கு விற்கிறார்கள்.'
          : 'Great question! Add your ingredients + gas/electricity + box cost, then add your time + 25% profit. Nearby home bakers typically price a 1 kg eggless cake at ₹550–₹850 (this is an estimate).',
      siteIds: [],
    };
  }

  if (q.includes('scheme') || q.includes('loan') || q.includes('fssai') || q.includes('udyam') || q.includes('योजना') || q.includes('திட்டம்')) {
    return {
      text:
        lang === 'hi'
          ? 'शुरुआत के लिए पहले मुफ्त Udyam रजिस्ट्रेशन करें। खाने के काम के लिए ₹100/वर्ष का बेसिक FSSAI लाइसेंस लें। सरकारी मदद के लिए PM विश्वकर्मा या मुद्रा शिशु योजना देखें।'
          : 'Start with a free Udyam MSME registration. If you sell food or pickles, get the ₹100/year Basic FSSAI registration. For toolkit or loan help, check PM Vishwakarma or MUDRA Shishu.',
      siteIds: ['udyam', 'fssai', 'vishwakarma'],
    };
  }

  return {
    text:
      lang === 'ta'
        ? 'முதலில் ஒரு புகைப்படம் எடுத்து உங்கள் கடையைத் தொடங்குங்கள், பிறகு WhatsApp போஸ்டர் செய்து 3 அக்கம்பக்கத்தாரிடம் பகிருங்கள். உங்களுக்கு எந்த உதவி வேண்டும்?'
        : lang === 'hi'
        ? 'शुरुआत करने के लिए पहले 1 फोटो से अपनी दुकान बनाएं, फिर WhatsApp पोस्टर बनाकर 3 पड़ोसियों को भेजें। मैं और किस तरह मदद करूँ?'
        : 'Start simple: add 1 photo to create your shop, generate a WhatsApp poster in your language, and share it with 3 neighbours today. How else can I help?',
    siteIds: ['udyam', 'wab'],
  };
}
