/**
 * Frontend API client with graceful mock fallback (Addendum PRD Section 7).
 * Attempts real backend endpoints when VITE_API_BASE_URL is configured;
 * otherwise returns realistic mocked data flagged with `isMock: true`.
 */

import { LIVE, build, hasSession } from './api';

const API_BASE = import.meta.env?.VITE_API_BASE_URL || '';

async function tryFetchJson(path, options = {}, timeoutMs = 2800) {
  if (!API_BASE) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const REPLY_BANK = {
  kn: [
    'ಹೌದು, ಲಭ್ಯವಿದೆ! ಆರ್ಡರ್‌ಗೆ ತಕ್ಕಂತೆ ತಾಜಾ ಮಾಡಿಕೊಡುತ್ತೇವೆ.',
    'ಈ ಪ್ಯಾಕ್‌ನ ಬೆಲೆ ₹{{price}}.',
    'ನಿಮ್ಮ ಪ್ರದೇಶ ಮತ್ತು ಸಮಯ ತಿಳಿಸುವಿರಾ?',
  ],
  en: [
    'Yes, available! Freshly made to order.',
    'Price is ₹{{price}} for this pack.',
    'Can you share your area & preferred time?',
  ],
  hi: [
    'जी हाँ, उपलब्ध है! ताज़ा बनाकर देंगे।',
    'इस पैक की कीमत ₹{{price}} है।',
    'कृपया अपना इलाका और समय बताएं?',
  ],
  ta: [
    'ஆம், கிடைக்கும்! புதிதாகத் தயாரித்து தருவோம்.',
    'இதன் விலை ₹{{price}} மட்டுமே.',
    'உங்கள் பகுதி மற்றும் நேரத்தை சொல்லுங்கள்?',
  ],
  bn: [
    'হ্যাঁ, পাওয়া যাবে! একদম তাজা বানিয়ে দেব।',
    'এই প্যাকটির দাম ₹{{price}}।',
    'আপনার এলাকা ও সময় একটু জানাবেন?',
  ],
};

export async function fetchSuggestedReplies({
  threadId,
  lastMessages = [],
  sellerLanguage = 'en',
  listingContext = {},
}) {
  const remote = await tryFetchJson('/api/chat/suggest-replies', {
    method: 'POST',
    body: JSON.stringify({ threadId, lastMessages: lastMessages.slice(-3), sellerLanguage, listingContext }),
  });
  if (remote?.suggestions?.length) {
    return { suggestions: remote.suggestions.slice(0, 3), isMock: false };
  }

  await new Promise((r) => setTimeout(r, 380));
  const price = listingContext?.price || 650;
  const templates = REPLY_BANK[sellerLanguage] || REPLY_BANK.en;
  let suggestions = templates.map((s) => s.replaceAll('{{price}}', String(price)).slice(0, 60));
  // From hirounak's addendum service (feat/addendum-backend): if the buyer asked about price,
  // put the price reply first. Moved here so no extra server is needed for reply chips.
  const last = lastMessages[lastMessages.length - 1];
  const lastText = String(last?.originalText || last?.text || '').toLowerCase();
  if (/price|cost|rate|कीमत|दाम|விலை|ಬೆಲೆ|ధర|দাম/.test(lastText) && suggestions.length >= 2) {
    suggestions = [suggestions[1], suggestions[0], ...suggestions.slice(2)];
  }
  return { suggestions: suggestions.slice(0, 3), isMock: true };
}

export async function fetchTodayTasks({ hasShop, unreadCount = 1 }) {
  // Live: Part 2's Today card (GET /api/build/today).
  if (LIVE && hasSession()) {
    try {
      const today = await build.get('/today');
      return { tasks: (today?.tasks || []).slice(0, 3), isMock: false };
    } catch {
      // fall back to the sample tasks below
    }
  }

  const tasks = [
    {
      key: 'reply-msgs',
      route: '/chat',
      title: `Reply to ${unreadCount} buyer message(s)`,
      done: false,
    },
    {
      key: 'festival-offer',
      route: '/me/ads/festival',
      title: 'Post your festival offer poster',
      done: false,
    },
    hasShop
      ? {
          key: 'share-qr',
          route: '/me/share',
          title: 'Share your shop QR card on WhatsApp',
          done: false,
        }
      : {
          key: 'add-photo',
          route: '/onboarding/shop',
          title: 'Add a bright photo of your best item',
          done: false,
        },
  ];
  return { tasks: tasks.slice(0, 3), isMock: true };
}

export async function syncOrderStatus(orderId, status) {
  const remote = await tryFetchJson(`/api/orders/${orderId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  if (remote?.order) return { order: remote.order, isMock: false };
  return { order: { id: orderId, status }, isMock: true };
}

export async function syncSavedSeller(sellerId, saved) {
  const remote = await tryFetchJson(`/api/saved/${sellerId}`, {
    method: saved ? 'POST' : 'DELETE',
  });
  return { ok: true, isMock: !remote };
}
