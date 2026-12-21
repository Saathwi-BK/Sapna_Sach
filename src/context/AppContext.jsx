import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { englishCity } from '../lib/cityNames';
import { LIVE, build, currentPosition, deal, find, hasSession, signOutLive } from '../lib/api';
import { loadLiveState } from '../lib/liveSync';
import { ensureLocaleLoaded, loadScriptFont, translate } from '../lib/i18n';
import { generateUniqueSlug } from '../lib/slug';
import {
  DEMO_INITIAL_THREADS,
  DEMO_LISTINGS,
  DEMO_NEEDS,
  DEMO_REVIEWS,
  DEMO_SELLERS,
  DEMO_START_PLAN,
} from '../data/demoData';

const STORAGE_KEY = 'sapne_sach_state_v1';

const DEFAULT_STATE = {
  lang: 'en',
  a11yMode: false,
  voiceHelp: false,
  celebrationsEnabled: true,
  walkthroughSeen: {},
  visitCount: 1,
  installPromptDismissed: false,
  savedSellers: ['seller-lakshmi'],
  orders: [
    {
      id: 'order-demo-1',
      listingId: 'list-1',
      buyerId: 'buyer-ramesh',
      buyerName: 'Ramesh Verma',
      sellerId: 'seller-lakshmi',
      sellerName: 'Lakshmi Home Bakes',
      item: 'Eggless Vanilla Berry Celebration Cake (2 kg)',
      qty: '1',
      price: 900,
      status: 'Preparing',
      statusHistory: [
        { status: 'Placed', at: '10:15 AM' },
        { status: 'Accepted', at: '10:20 AM' },
        { status: 'Preparing', at: '11:00 AM' },
      ],
      createdAt: 'Today, 10:15 AM',
      isDemo: true,
    },
  ],
  user: null, // { id, name, roleMode, skill, charge, challenge, city, hasShop, shopId }
  listings: DEMO_LISTINGS,
  sellers: DEMO_SELLERS,
  needs: DEMO_NEEDS,
  offers: [
    {
      id: 'offer-demo-1',
      listingId: 'list-1',
      listingTitle: 'Eggless Vanilla Berry Celebration Cake (2 kg)',
      listedPrice: 950,
      fromId: 'buyer-ramesh',
      fromName: 'Ramesh Verma',
      toId: 'seller-lakshmi',
      toName: 'Lakshmi Home Bakes',
      price: 900,
      note: 'For Saturday evening birthday party, 20 guests',
      status: 'pending',
      createdAt: '10:15 AM',
      isDemo: true,
    },
  ],
  threads: DEMO_INITIAL_THREADS,
  reviews: DEMO_REVIEWS,
  completedPlanSteps: ['step-1'],
  adDraftSeed: null,
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const rawSellers = Array.isArray(parsed.sellers) ? parsed.sellers : DEFAULT_STATE.sellers;
        const usedSlugs = [];
        const hydratedSellers = rawSellers.map((s) => {
          const demoMatch = DEMO_SELLERS.find((d) => d.id === s.id);
          let slug = s.slug || demoMatch?.slug || generateUniqueSlug(s.shopName || s.id, usedSlugs);
          if (usedSlugs.includes(slug)) {
            slug = generateUniqueSlug(s.shopName || s.id, usedSlugs);
          }
          usedSlugs.push(slug);
          return { ...s, slug };
        });
        return { ...DEFAULT_STATE, ...parsed, sellers: hydratedSellers };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_STATE;
  });

  const [liveLoading, setLiveLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [toast, setToast] = useState(null);
  const [celebrationEvent, setCelebrationEvent] = useState(null);
  const [, setLocaleTick] = useState(0);

  useEffect(() => {
    setState((prev) => ({ ...prev, visitCount: (prev.visitCount || 0) + 1 }));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    loadScriptFont(state.lang);
    document.documentElement.lang = state.lang;
    ensureLocaleLoaded(state.lang).then(() => setLocaleTick((n) => n + 1));
  }, [state.lang]);

  useEffect(() => {
    if (state.a11yMode) {
      document.documentElement.classList.add('a11y-mode');
    } else {
      document.documentElement.classList.remove('a11y-mode');
    }
  }, [state.a11yMode]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // ---- Live mode: real backends (Part 2, Half A, Half B) ----
  const isLiveUser = LIVE && Boolean(state.user?.isLive) && hasSession();

  const refreshLive = useCallback(async () => {
    if (!LIVE || !hasSession()) return;
    setLiveLoading(true);
    try {
      const live = await loadLiveState();
      setState((prev) => ({ ...prev, ...live, user: live.user ? { ...prev.user, ...live.user } : prev.user }));
      return live.user;
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    // Live mode: a person saved from the old demo (no real account) is signed out.
    if (LIVE && (!hasSession() || !state.user?.isLive) && state.user) {
      setState((prev) => ({ ...prev, user: null }));
    }
    if (LIVE && hasSession()) refreshLive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshLive]);

  /** Runs a backend call for an action the screen has already shown; reports failures plainly. */
  const liveDo = async (fn, { refresh = true } = {}) => {
    if (!isLiveUser) return null;
    try {
      const out = await fn();
      if (refresh) refreshLive();
      return out;
    } catch (e) {
      showToast(e?.message || 'Could not save. Please try again.', 'error');
      if (refresh) refreshLive();
      return null;
    }
  };

  const showToast = (message, tone = 'info') => {
    setToast({ id: Date.now(), message, tone });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2900 ? null : prev));
    }, 3200);
  };

  const t = (key, vars) => translate(state.lang, key, vars);

  const setLang = (lang) => setState((prev) => ({ ...prev, lang }));
  const toggleA11y = () =>
    setState((prev) => ({
      ...prev,
      a11yMode: !prev.a11yMode,
      voiceHelp: !prev.a11yMode ? true : prev.voiceHelp,
    }));
  const toggleVoiceHelp = () => setState((prev) => ({ ...prev, voiceHelp: !prev.voiceHelp }));
  const toggleCelebrations = () =>
    setState((prev) => ({ ...prev, celebrationsEnabled: !prev.celebrationsEnabled }));
  const markWalkthroughSeen = (screenKey) =>
    setState((prev) => ({
      ...prev,
      walkthroughSeen: { ...(prev.walkthroughSeen || {}), [screenKey]: true },
    }));
  const dismissInstallPrompt = () =>
    setState((prev) => ({ ...prev, installPromptDismissed: true }));

  const triggerCelebrate = (type, message) => {
    if (!state.celebrationsEnabled) return;
    setCelebrationEvent({ id: Date.now(), type, message });
    setTimeout(() => {
      setCelebrationEvent((prev) => (prev && Date.now() - prev.id >= 1900 ? null : prev));
    }, 2100);
  };

  const signInDemo = (preset = 'seller') => {
    if (LIVE) return; // live mode has real accounts only
    if (preset === 'buyer') {
      setState((prev) => ({
        ...prev,
        lang: 'hi',
        user: {
          id: 'buyer-ramesh',
          name: 'Ramesh Verma',
          roleMode: 'buyer',
          skill: '',
          charge: '',
          challenge: '',
          city: 'Chennai',
          hasShop: false,
          shopId: null,
        },
      }));
      return;
    }
    setState((prev) => ({
      ...prev,
      user: {
        id: 'user-lakshmi',
        name: prev.lang === 'ta' ? 'லட்சுமி' : prev.lang === 'hi' ? 'लक्ष्मी' : prev.lang === 'bn' ? 'লক্ষ্মী' : prev.lang === 'kn' ? 'ಲಕ್ಷ್ಮಿ' : 'Lakshmi',
        roleMode: 'dreamer',
        skill: 'Baking eggless cakes',
        charge: '₹650',
        challenge: 'Finding local customers',
        city: 'Chennai',
        hasShop: false,
        shopId: null,
      },
    }));
  };

  const updateUser = (patch) => {
    setState((prev) => ({
      ...prev,
      user: prev.user ? { ...prev.user, ...patch } : null,
    }));
  };

  /** Saves who I am + profile answers. Real accounts: to Part 2 (PUT /me/profile). */
  const saveProfile = async (patch) => {
    const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== ''));
    if (clean.city) clean.city = englishCity(clean.city); // store "Bengaluru", not "बेंगलुरु"
    const stage = clean.stage || state.user?.stage || 'beginner';
    const roleMode = stage === 'buyer' ? 'buyer' : state.user?.hasShop ? 'seller' : 'dreamer';
    updateUser({ ...clean, stage, roleMode });
    if (LIVE && hasSession()) {
      const body = { stage };
      for (const k of ['name', 'skill', 'charge', 'challenge', 'city']) if (clean[k]) body[k] = String(clean[k]).slice(0, k === 'challenge' ? 160 : 80);
      await build.put('/me/profile', body);
    }
  };

  const createShopAndListing = (draft) => {
    const sellerId = state.user?.shopId || 'seller-me';
    const shopName = draft.shopName || `${state.user?.name || 'Lakshmi'}'s Kitchen`;
    const otherSlugs = state.sellers.filter((s) => s.id !== sellerId).map((s) => s.slug);
    const slug = generateUniqueSlug(shopName, otherSlugs);

    const newSeller = {
      id: sellerId,
      slug,
      name: state.user?.name || 'Lakshmi',
      shopName,
      city: draft.city || state.user?.city || 'Chennai',
      lat: 13.045,
      lng: 80.238,
      languages: Array.from(new Set([state.lang, 'en'])),
      categories: [draft.category || 'Bakery & Cakes'],
      isNew: true,
      foundingUntilDays: 7,
      brandColors: draft.brandColors || { primary: '#F59E0B', accent: '#3730A3', bg: '#FFF8EC' },
      story: draft.story || draft.description,
      phone: '',
      rating: 5.0,
      reviewCount: 0,
      priceRange: `₹${draft.price}`,
      distanceKm: 0.4,
      whyReasons: ['Founding Seller near you', `Speaks ${state.lang.toUpperCase()}`],
      isDemo: false,
    };

    const newListing = {
      id: `list-${Date.now()}`,
      sellerId,
      title: draft.title,
      category: draft.category || 'Bakery & Cakes',
      price: Number(draft.price) || 650,
      photoUrl: draft.photoUrl,
      description: draft.description,
      city: draft.city || 'Chennai',
      lat: 13.045,
      lng: 80.238,
      language: draft.language || state.lang,
      createdAt: new Date().toISOString().slice(0, 10),
      isDemo: false,
    };

    setState((prev) => {
      const existingIdx = prev.sellers.findIndex((s) => s.id === sellerId);
      const nextSellers =
        existingIdx >= 0
          ? prev.sellers.map((s) => (s.id === sellerId ? { ...s, ...newSeller } : s))
          : [newSeller, ...prev.sellers];

      const completed = prev.completedPlanSteps.includes('step-2')
        ? prev.completedPlanSteps
        : [...prev.completedPlanSteps, 'step-2'];

      return {
        ...prev,
        sellers: nextSellers,
        listings: [newListing, ...prev.listings],
        completedPlanSteps: completed,
        user: prev.user
          ? { ...prev.user, hasShop: true, roleMode: 'seller', shopId: sellerId }
          : prev.user,
      };
    });

    liveDo(async () => {
      const PART2_LANGS = ['en', 'hi', 'kn', 'ta', 'te', 'ml', 'mr', 'bn', 'gu', 'pa'];
      const languages = Array.from(new Set([state.lang, 'en'])).filter((l) => PART2_LANGS.includes(l));
      const category = String(draft.category || 'other').slice(0, 40);
      await build.put('/shop', {
        name: shopName.slice(0, 80),
        category,
        description: String(draft.description || draft.story || '').slice(0, 1000),
        languages,
        status: 'published',
      });
      // Where the shop is, so nearby buyers can find it. Part 2 shares only the rough area.
      try {
        const pos = await currentPosition();
        const areaName = String(draft.city || state.user?.city || 'Nearby').replace(/[\d#/]/g, '').trim().slice(0, 60) || 'Nearby';
        await build.put('/shop/location', { lat: pos.lat, lng: pos.lng, areaName: areaName.length >= 2 ? areaName : 'Nearby' });
      } catch {
        // location is optional: the shop still works, it just will not show in nearby search
      }
      const price = Number(draft.price) || 0;
      // Part 2 keeps the shop page's items; Half A's copy is what buyers find nearby.
      await build.post('/shop/listings', { title: String(draft.title).slice(0, 100), category, price });
      await find.post('/listings', { title: String(draft.title).slice(0, 120), price, category });
    });
    return { sellerId, slug, listingId: newListing.id };
  };

  const updateSellerProfile = (sellerId, patch) => {
    setState((prev) => {
      const otherSlugs = prev.sellers.filter((s) => s.id !== sellerId).map((s) => s.slug);
      const nextSlug = patch.shopName
        ? generateUniqueSlug(patch.shopName, otherSlugs)
        : undefined;
      return {
        ...prev,
        sellers: prev.sellers.map((s) =>
          s.id === sellerId
            ? { ...s, ...patch, ...(nextSlug ? { slug: nextSlug } : {}) }
            : s
        ),
      };
    });
  };

  const togglePlanStep = (stepId) => {
    setState((prev) => {
      const exists = prev.completedPlanSteps.includes(stepId);
      return {
        ...prev,
        completedPlanSteps: exists
          ? prev.completedPlanSteps.filter((id) => id !== stepId)
          : [...prev.completedPlanSteps, stepId],
      };
    });
  };

  const addNeed = (need) => {
    setState((prev) => ({
      ...prev,
      needs: [{ id: `need-${Date.now()}`, offerCount: 0, createdAt: 'Just now', isDemo: false, ...need }, ...prev.needs],
    }));
    liveDo(async () => {
      const pos = await currentPosition();
      return find.post('/needs', { text: need.text, lat: pos.lat, lng: pos.lng });
    });
  };

  const createOffer = (offer) => {
    const newOffer = {
      id: `offer-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ...offer,
    };
    setState((prev) => ({
      ...prev,
      offers: [newOffer, ...prev.offers],
    }));
    liveDo(() => {
      // Half B names the seller by user id; Half A gave it to us as seller.userId.
      const seller = state.sellers.find((x) => x.id === offer.toId);
      const sellerUserId = offer.toUserId || seller?.userId;
      if (!sellerUserId) throw new Error('This seller cannot take offers yet.');
      return deal.post('/offers', {
        sellerUserId,
        productName: String(offer.listingTitle || 'Order').slice(0, 160),
        price: Math.round(Number(offer.price) * 100) / 100,
        ...(offer.needId ? { needId: offer.needId } : {}),
      });
    });
    return newOffer;
  };

  const updateOfferStatus = (offerId, status, counterPrice) => {
    if (status === 'accepted' || status === 'rejected' || status === 'declined') {
      liveDo(() => deal.post(`/offers/${offerId}/${status === 'accepted' ? 'accept' : 'reject'}`));
    }
    setState((prev) => {
      const targetOffer = prev.offers.find((o) => o.id === offerId);
      let nextOrders = prev.orders || [];
      if (status === 'accepted' && targetOffer) {
        const newOrder = {
          id: `order-${Date.now()}`,
          listingId: targetOffer.listingId,
          buyerId: targetOffer.fromId,
          buyerName: targetOffer.fromName,
          sellerId: targetOffer.toId,
          sellerName: targetOffer.toName,
          item: targetOffer.listingTitle,
          qty: '1',
          price: targetOffer.price,
          status: 'Accepted',
          statusHistory: [
            { status: 'Placed', at: targetOffer.createdAt || 'Earlier' },
            { status: 'Accepted', at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
          ],
          createdAt: 'Just now',
          isDemo: false,
        };
        nextOrders = [newOrder, ...nextOrders];
      }
      return {
        ...prev,
        offers: prev.offers.map((o) =>
          o.id === offerId
            ? { ...o, status, ...(counterPrice ? { price: Number(counterPrice) } : {}) }
            : o
        ),
        orders: nextOrders,
      };
    });
  };

  const toggleSavedSeller = (sellerId) => {
    const wasSaved = (state.savedSellers || []).includes(sellerId);
    liveDo(
      () => (wasSaved ? find.del(`/favourites/${sellerId}`) : find.post('/favourites', { shopId: sellerId })),
      { refresh: false }
    );
    setState((prev) => {
      const current = prev.savedSellers || [];
      const exists = current.includes(sellerId);
      return {
        ...prev,
        savedSellers: exists ? current.filter((id) => id !== sellerId) : [sellerId, ...current],
      };
    });
  };

  const advanceOrderStatus = (orderId, nextStatus) => {
    // Half B tracks one step: each side says the deal is done; it is done when both have.
    const liveOrder = (state.orders || []).find((o) => o.id === orderId);
    if (liveOrder?.dealId) liveDo(() => deal.post(`/deals/${liveOrder.dealId}/done`, { done: true }));
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setState((prev) => {
      const ord = (prev.orders || []).find((o) => o.id === orderId);
      const nextOrders = (prev.orders || []).map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: nextStatus,
              statusHistory: [...(o.statusHistory || []), { status: nextStatus, at: nowTime }],
            }
          : o
      );

      const sysMsg = ord
        ? {
            id: `m-ord-${Date.now()}`,
            type: 'order-status',
            fromId: ord.sellerId,
            senderRole: 'seller',
            originalText: `Order update: ${ord.item} is now ${nextStatus}`,
            originalLang: 'en',
            translations: {
              en: `Order update: ${ord.item} is now ${nextStatus}`,
              hi: `ऑर्डर अपडेट: ${ord.item} अब "${nextStatus}" स्थिति में है`,
              ta: `ஆர்டர் தகவல்: ${ord.item} இப்போது "${nextStatus}" நிலையில் உள்ளது`,
              bn: `অর্ডার আপডেট: ${ord.item} এখন "${nextStatus}" পর্যায়ে আছে`,
              kn: `ಆರ್ಡರ್ ಮಾಹಿತಿ: ${ord.item} ಈಗ "${nextStatus}" ಹಂತದಲ್ಲಿದೆ`,
            },
            createdAt: nowTime,
          }
        : null;

      const nextThreads =
        ord && sysMsg
          ? prev.threads.map((th) =>
              th.sellerId === ord.sellerId
                ? { ...th, messages: [...th.messages, sysMsg] }
                : th
            )
          : prev.threads;

      return { ...prev, orders: nextOrders, threads: nextThreads };
    });
  };

  const appendMessage = (threadId, msg, needsSellerFlag = false) => {
    setState((prev) => ({
      ...prev,
      threads: prev.threads.map((th) =>
        th.id === threadId
          ? {
              ...th,
              needsSeller: needsSellerFlag ? true : th.needsSeller,
              messages: [...th.messages, msg],
            }
          : th
      ),
    }));
  };

  const takeOverThread = (threadId) => {
    setState((prev) => ({
      ...prev,
      threads: prev.threads.map((th) =>
        th.id === threadId ? { ...th, autoAgentActive: false, needsSeller: false } : th
      ),
    }));
  };

  const ensureThreadForSeller = (seller) => {
    const existing = state.threads.find((th) => th.sellerId === seller.id);
    if (existing) return existing.id;
    const newId = `thread-${seller.id}`;
    const newThread = {
      id: newId,
      sellerId: seller.id,
      sellerName: `${seller.name} (${seller.shopName})`,
      sellerLang: seller.languages?.[0] || 'ta',
      buyerId: state.user?.id || 'buyer-guest',
      buyerName: state.user?.name || 'Buyer',
      buyerLang: state.lang,
      autoAgentActive: true,
      needsSeller: false,
      messages: [
        {
          id: `m-${Date.now()}`,
          fromId: seller.id,
          senderRole: 'seller',
          isAutoReply: true,
          originalText: `Welcome to ${seller.shopName}! Tell me what you need and I will reply in your language.`,
          originalLang: seller.languages?.[0] || 'en',
          translations: {
            en: `Welcome to ${seller.shopName}! Tell me what you need and I will reply in your language.`,
            hi: `${seller.shopName} में स्वागत है! अपनी ज़रूरत बताएं, मैं आपकी भाषा में जवाब दूँगी।`,
            ta: `${seller.shopName}-க்கு நல்வரவு! உங்களுக்கு என்ன வேண்டும் என்று சொல்லுங்கள்.`,
            bn: `${seller.shopName}-এ স্বাগতম! আপনার কী প্রয়োজন বলুন।`,
            kn: `${seller.shopName} ಗೆ ಸ್ವಾಗತ! ನಿಮಗೆ ಏನು ಬೇಕು ಎಂದು ಹೇಳಿ, ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲೇ ಉತ್ತರಿಸುತ್ತೇನೆ.`,
          },
          createdAt: 'Now',
        },
      ],
    };
    setState((prev) => ({ ...prev, threads: [newThread, ...prev.threads] }));
    return newId;
  };

  const addReview = (review) => {
    const order = (state.orders || []).find((o) => o.id === review.orderId);
    if (order?.dealId) {
      liveDo(async () => {
        await deal.post('/reviews', { dealId: order.dealId, shopId: order.sellerUserId, text: review.text });
        await deal.post('/ratings', { dealId: order.dealId, score: Number(review.rating) || 5 });
      });
    }
    setState((prev) => ({
      ...prev,
      reviews: [{ id: `rev-${Date.now()}`, date: 'Today', verified: true, ...review }, ...prev.reviews],
    }));
  };

  const setAdDraftSeed = (seed) => {
    setState((prev) => ({ ...prev, adDraftSeed: seed }));
  };

  const resetDemo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(DEFAULT_STATE);
    showToast('Demo data reset');
  };

  const signOut = () => {
    if (LIVE) signOutLive();
    setState((prev) => ({ ...prev, user: null }));
  };

  const myShop =
    state.sellers.find((s) => s.id === (state.user?.shopId || 'seller-me')) ||
    state.sellers[0];

  const value = {
    state,
    t,
    isOffline,
    toast,
    showToast,
    celebrationEvent,
    triggerCelebrate,
    setLang,
    toggleA11y,
    toggleVoiceHelp,
    toggleCelebrations,
    markWalkthroughSeen,
    dismissInstallPrompt,
    signInDemo,
    signOut,
    saveProfile,
    refreshLive,
    liveLoading,
    isLive: LIVE,
    isLiveUser,
    updateUser,
    createShopAndListing,
    updateSellerProfile,
    togglePlanStep,
    addNeed,
    createOffer,
    updateOfferStatus,
    toggleSavedSeller,
    advanceOrderStatus,
    appendMessage,
    takeOverThread,
    ensureThreadForSeller,
    addReview,
    setAdDraftSeed,
    resetDemo,
    myShop,
    totalPlanSteps: DEMO_START_PLAN.length,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
