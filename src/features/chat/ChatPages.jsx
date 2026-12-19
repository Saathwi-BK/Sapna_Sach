import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  Mic,
  Send,
  Tag,
  UserCheck,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useVoice } from '../../hooks/useVoice';
import { getLanguageMeta } from '../../lib/i18n';
import { detectCustomNeed, translateMessageText } from '../../lib/aiEngine';
import { fetchSuggestedReplies } from '../../lib/mockApi';
import {
  AIChip,
  DemoDataChip,
  InlineSpeak,
  PageHeader,
} from '../../components/ui/Buttons';
import { OfferSheet } from '../../components/cards/Cards';
import { Seo } from '../../components/seo/Seo';
import { LiveChatListPage, LiveChatThreadPage } from './LiveChat';

function DemoChatListPage() {
  const { state, t } = useApp();
  const navigate = useNavigate();

  return (
    <div>
      <Seo title={`${t('chat.title')} | Sapne Sach`} canonicalPath="/chat" noindex />
      <PageHeader title={t('chat.title')} backTo="/market" rightSlot={<DemoDataChip />} />
      <div className="page-pad">
        {state.threads.map((th) => {
          const last = th.messages[th.messages.length - 1];
          const preview = last?.translations?.[state.lang] || last?.originalText || '';
          return (
            <button
              key={th.id}
              type="button"
              onClick={() => navigate(`/chat/${th.id}`)}
              className="ss-card ss-card-interactive"
              style={{ display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left' }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  background: 'var(--saffron-500)',
                  color: 'var(--indigo-900)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 'var(--fs-h2)',
                  flexShrink: 0,
                }}
              >
                {th.sellerName.charAt(0)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: 'var(--indigo-900)' }}>{th.sellerName}</strong>
                  <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{last?.createdAt}</span>
                </div>
                <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-700)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {preview}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DemoChatThreadPage() {
  const { threadId } = useParams();
  const { state, appendMessage, takeOverThread, createOffer, showToast, t } = useApp();
  const navigate = useNavigate();

  const thread = state.threads.find((th) => th.id === threadId) || state.threads[0];
  const [input, setInput] = useState('');
  const [translating, setTranslating] = useState(false);
  const [expandedOrig, setExpandedOrig] = useState({});
  const [offerOpen, setOfferOpen] = useState(false);
  const [replyChips, setReplyChips] = useState([]);
  const [chipsLoading, setChipsLoading] = useState(false);
  const [chipsMock, setChipsMock] = useState(true);

  const { listening, startListening, stopListening, transcript } = useVoice(state.lang);

  React.useEffect(() => {
    if (transcript) setInput(transcript);
  }, [transcript]);

  const lastMsg = thread?.messages?.[thread.messages.length - 1];
  const myRole = state.user?.roleMode === 'seller' ? 'seller' : 'buyer';
  const showReplySuggestions = Boolean(lastMsg && lastMsg.senderRole !== myRole && !input.trim());

  React.useEffect(() => {
    if (!thread || !showReplySuggestions) return undefined;
    let active = true;
    setChipsLoading(true);
    const listing = state.listings.find((l) => l.id === thread.listingId) || state.listings[0];
    fetchSuggestedReplies({
      threadId: thread.id,
      lastMessages: thread.messages.slice(-3),
      sellerLanguage: state.lang,
      listingContext: listing ? { price: listing.price, title: listing.title } : {},
    })
      .then((res) => {
        if (active) {
          setReplyChips(res.suggestions || []);
          setChipsMock(Boolean(res.isMock));
        }
      })
      .catch(() => {
        if (active) setReplyChips([]);
      })
      .finally(() => {
        if (active) setChipsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [thread?.id, thread?.messages?.length, state.lang, showReplySuggestions]);

  const activeOrder = (state.orders || []).find((o) => o.sellerId === thread?.sellerId);

  if (!thread) return null;

  const myLang = state.lang;
  const partnerLang = myLang === thread.sellerLang ? thread.buyerLang : thread.sellerLang;
  const myLangName = getLanguageMeta(myLang).nativeName;
  const partnerLangName = getLanguageMeta(partnerLang).nativeName;

  const handleSend = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text) return;

    setInput('');
    setTranslating(true);
    try {
      const translations = await translateMessageText(text, myLang, ['en', 'hi', 'ta', 'bn', 'kn']);
      const needsSeller = detectCustomNeed(text);

      const newMsg = {
        id: `m-${Date.now()}`,
        fromId: state.user?.id || 'buyer-ramesh',
        senderRole: state.user?.roleMode === 'seller' ? 'seller' : 'buyer',
        originalText: text,
        originalLang: myLang,
        translations,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      appendMessage(thread.id, newMsg, needsSeller);

      // Simulated live reply from Sales Agent if active and user is in buyer role
      if (thread.autoAgentActive && state.user?.roleMode !== 'seller') {
        const replyOrig = needsSeller
          ? 'சிறப்பு கோரிக்கை பெறப்பட்டது! விற்பனையாளர் லட்சுமி விரைவில் நேரடியாகப் பதிலளிப்பார்.'
          : 'நன்றி! உங்கள் ஆர்டர் சனிக்கிழமைக்குக் கிடைக்கும். கீழே உள்ள "விலை கேளுங்கள்" பொத்தானை அழுத்தி ஆஃபர் அனுப்பவும்.';
        const replyTranslations = await translateMessageText(replyOrig, thread.sellerLang, ['en', 'hi', 'ta', 'bn', 'kn']);
        if (!needsSeller) {
          replyTranslations.en = 'Thank you! Available for Saturday. Tap Make Offer below to confirm your price.';
          replyTranslations.hi = 'धन्यवाद! शनिवार के लिए उपलब्ध है। अपनी कीमत भेजने के लिए नीचे ऑफर बटन दबाएँ।';
          replyTranslations.bn = 'ধন্যবাদ! শনিবারের জন্য পাওয়া যাবে। নিচে অফার বাটনে ক্লিক করে দাম পাঠান।';
        } else {
          replyTranslations.en = 'Custom request noted! Seller Lakshmi has been alerted to reply personally.';
          replyTranslations.hi = 'विशेष अनुरोध नोट कर लिया गया है! विक्रेता लक्ष्मी स्वयं उत्तर देंगी।';
          replyTranslations.bn = 'বিশেষ অনুরোধ নোট করা হয়েছে! বিক্রেতা লক্ষ্মী নিজেই উত্তর দেবেন।';
        }
        appendMessage(
          thread.id,
          {
            id: `m-auto-${Date.now()}`,
            fromId: thread.sellerId,
            senderRole: 'seller',
            isAutoReply: true,
            originalText: replyOrig,
            originalLang: thread.sellerLang,
            translations: replyTranslations,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          needsSeller
        );
      }
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Seo title={`${thread.sellerName} | Sapne Sach`} canonicalPath={`/chat/${thread.id}`} noindex />
      <PageHeader
        title={thread.sellerName}
        subtitle={t('chat.sendingLang', { from: myLangName, to: partnerLangName })}
        backTo="/market"
        rightSlot={
          <button
            type="button"
            className="ss-chip ss-chip-saffron"
            style={{ flexShrink: 0 }}
            onClick={() => setOfferOpen(true)}
          >
            <Tag size={15} /> {t('match.offerBtn')}
          </button>
        }
      />

      <div className="page-pad" style={{ flex: 1 }}>
        {/* Sales Agent status & Needs Seller banner (PRD Section 7.20) */}
        {thread.needsSeller && (
          <div className="ss-card" style={{ background: 'var(--warning-bg)', borderColor: '#F59E0B', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--warning)', fontSize: 'var(--fs-caption)' }}>
              <AlertTriangle size={18} /> {t('chat.needsSeller')}
            </span>
            <button
              type="button"
              className="ss-chip"
              onClick={() => {
                takeOverThread(thread.id);
                showToast('You took over the chat!');
              }}
            >
              <UserCheck size={15} /> {t('chat.takeOver')}
            </button>
          </div>
        )}

        {thread.autoAgentActive && !thread.needsSeller && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: 'var(--indigo-50)', padding: '8px 12px', borderRadius: 12 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-700)' }}>
              <Bot size={16} style={{ flexShrink: 0 }} /> {t('chat.autoReplyTag')}
            </span>
            <button
              type="button"
              className="ss-chip"
              style={{ minHeight: 32, fontSize: 'var(--fs-caption)', flexShrink: 0 }}
              onClick={() => {
                takeOverThread(thread.id);
                showToast('Sales assistant paused — you are replying directly');
              }}
            >
              {t('chat.takeOver')}
            </button>
          </div>
        )}

        {/* Messages */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {thread.messages.map((msg) => {
            const isMine =
              (state.user?.roleMode === 'seller' && msg.senderRole === 'seller') ||
              (state.user?.roleMode !== 'seller' && msg.senderRole === 'buyer');
            const translated = msg.translations?.[myLang] || msg.originalText;
            const showOrig = Boolean(expandedOrig[msg.id]);

            return (
              <div
                key={msg.id}
                style={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  background: isMine ? 'var(--saffron-100)' : 'var(--white)',
                  border: `1px solid ${isMine ? '#F59E0B' : 'var(--line)'}`,
                  borderRadius: 18,
                  padding: '10px 14px',
                  boxShadow: 'var(--shadow-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="ss-chip" style={{ minHeight: 28, padding: '2px 10px', fontSize: 'var(--fs-caption)' }}>
                    {getLanguageMeta(msg.originalLang).nativeName}
                    {msg.isAutoReply ? ` · ${t('chat.autoReplyTag')}` : ''}
                  </span>
                  <InlineSpeak text={translated} langOverride={myLang} />
                </div>

                <p style={{ fontSize: 'var(--fs-body)', fontWeight: 600, color: 'var(--indigo-900)', lineHeight: 1.5 }}>
                  {translated}
                </p>

                {msg.originalLang !== myLang && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedOrig((p) => ({ ...p, [msg.id]: !p[msg.id] }))}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: 'var(--indigo-700)',
                        fontSize: 'var(--fs-caption)',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        cursor: 'pointer',
                      }}
                    >
                      {showOrig ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {showOrig ? t('chat.hideOriginal') : t('chat.showOriginal')}
                    </button>
                    {showOrig && (
                      <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', marginTop: 4 }}>
                        {msg.originalText}
                      </p>
                    )}
                  </div>
                )}
                <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', alignSelf: 'flex-end' }}>
                  {msg.createdAt}
                </span>
              </div>
            );
          })}

          {translating && (
            <div className="ss-chip ss-chip-indigo" style={{ alignSelf: 'flex-start' }}>
              {t('chat.translating')}
            </div>
          )}
        </div>

        {/* Active Order Timeline Pill (F11) */}
        {activeOrder && (
          <button
            type="button"
            onClick={() => navigate(`/orders/${activeOrder.id}`)}
            className="ss-card ss-card-interactive"
            style={{
              padding: '10px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'var(--saffron-100)',
              borderColor: '#F59E0B',
            }}
          >
            <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 700, color: 'var(--indigo-900)' }}>
              Order: {activeOrder.status} · ₹{activeOrder.price}
            </span>
            <span className="ss-chip" style={{ minHeight: 28, fontSize: 'var(--fs-caption)' }}>Track</span>
          </button>
        )}

        {/* Composer */}
        {/* F5 Smart Reply Chips (never auto-send; tap fills composer) */}
        {showReplySuggestions && (chipsLoading || replyChips.length > 0) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AIChip label={t('replyChips.label')} />
              {chipsMock && <DemoDataChip />}
            </div>
            {chipsLoading ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="ss-skeleton" style={{ height: 36, width: 120 }} />
                <div className="ss-skeleton" style={{ height: 36, width: 140 }} />
              </div>
            ) : (
              <div className="h-scroll">
                {replyChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setInput(chip)}
                    className="ss-chip ss-chip-indigo"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div
          className="ss-card"
          style={{
            marginTop: showReplySuggestions ? 'var(--space-1)' : 'auto',
            marginBottom: 'env(safe-area-inset-bottom, 0px)',
            padding: 'var(--space-3)',
            display: 'flex',
            gap: 'var(--space-2)',
            alignItems: 'center',
          }}
        >
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            className="ss-chip ss-chip-saffron"
            style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', padding: 0 }}
            aria-label={t('voice.tapToSpeak')}
          >
            <Mic size={20} color={listening ? 'var(--error)' : 'var(--indigo-900)'} />
          </button>
          <input
            className="ss-input"
            style={{ flex: 1 }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={t('chat.typeMessage')}
            aria-label={t('chat.typeMessage')}
          />
          <button
            type="button"
            onClick={() => handleSend()}
            className="ss-btn ss-btn-primary ss-btn-compact"
            style={{ minWidth: 48, minHeight: 48, padding: '0 14px' }}
            aria-label="Send"
          >
            <Send size={18} />
          </button>
        </div>
      </div>

      <OfferSheet
        open={offerOpen}
        onClose={() => setOfferOpen(false)}
        target={{ title: `${thread.sellerName} order`, listedPrice: 950 }}
        onSubmit={({ price, note }) => {
          createOffer({
            listingId: thread.listingId || 'list-1',
            listingTitle: `${thread.sellerName} order`,
            listedPrice: 950,
            fromId: state.user?.id || 'buyer-ramesh',
            fromName: state.user?.name || 'Ramesh Verma',
            toId: thread.sellerId,
            toName: thread.sellerName,
            price,
            note,
          });
          showToast(`Offer of ₹${price} sent!`);
          navigate('/market?tab=offers');
        }}
      />
    </div>
  );
}

// Connected and signed in: real chats from Half B. Otherwise the demo chats.
export function ChatListPage() {
  const { isLiveUser } = useApp();
  return isLiveUser ? <LiveChatListPage /> : <DemoChatListPage />;
}

export function ChatThreadPage() {
  const { isLiveUser } = useApp();
  return isLiveUser ? <LiveChatThreadPage /> : <DemoChatThreadPage />;
}
