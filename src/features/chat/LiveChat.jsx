import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useLive } from '../../hooks/useLive';
import { deal, sessionUserId } from '../../lib/api';
import { EmptyState, PageHeader, PrimaryButton, SkeletonCard } from '../../components/ui/Buttons';
import { Seo } from '../../components/seo/Seo';

/** Real chats (Half B, features 25 and 65). A chat always belongs to an offer or a request. */
export function LiveChatListPage() {
  const { state } = useApp();
  const navigate = useNavigate();
  const { data, loading, error } = useLive(() => deal.get('/me/chats'), []);
  const nameOf = (userId) => state.sellers.find((s) => s.userId === userId)?.shopName || 'Chat';

  return (
    <div>
      <Seo title="Chats | Sapne Sach" canonicalPath="/chat" noindex />
      <PageHeader title="Chats" backTo="/market" />
      <div className="page-pad">
        {loading && <SkeletonCard />}
        {error && <p role="alert" className="ss-card">{error.message}</p>}
        {!loading && !error && (data?.chats || []).length === 0 && (
          <EmptyState message="No chats yet. A chat opens when you send an offer or a seller answers your request." actionLabel="Find sellers" onAction={() => navigate('/match')} />
        )}
        {(data?.chats || []).map((c) => (
          <button key={c.id} type="button" className="ss-card ss-card-interactive" style={{ textAlign: 'left', width: '100%' }} onClick={() => navigate(`/chat/${c.id}`)}>
            <strong>{nameOf(c.otherUserId)}</strong>
            <p style={{ color: 'var(--ink-500)', fontSize: 'var(--fs-caption)' }}>{c.lastMessage?.text || (c.offerId ? 'About your offer' : 'About your request')}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function LiveChatThreadPage() {
  const { threadId } = useParams();
  const { state, showToast } = useApp();
  const me = sessionUserId();
  const [chat, setChat] = useState(null);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState('');
  const endRef = useRef(null);

  const load = async () => {
    try {
      setChat(await deal.get(`/chats/${threadId}`));
      setError(null);
    } catch (e) {
      setError(e);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000); // new messages every 5 seconds
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId]);

  useEffect(() => endRef.current?.scrollIntoView({ block: 'end' }), [chat?.messages?.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const m = await deal.post(`/chats/${threadId}/messages`, { text: text.trim() });
      setWarning(m.warning || '');
      setText('');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const turnOnTranslation = async () => {
    try {
      await deal.post(`/chats/${threadId}/translation-consent`, { granted: true, language: state.lang });
      showToast('Messages will be translated into your language');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <Seo title="Chat | Sapne Sach" canonicalPath={`/chat/${threadId}`} noindex />
      <PageHeader title="Chat" backTo="/chat" rightSlot={<button type="button" className="ss-chip" onClick={turnOnTranslation}>Translate</button>} />
      <div className="page-pad" style={{ gap: 8 }}>
        {error && <p role="alert" className="ss-card">{error.message}</p>}
        {!chat && !error && <SkeletonCard />}
        {(chat?.messages || []).map((m) => {
          const mine = m.senderUserId === me;
          return (
            <div key={m.id} className="ss-card" style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', background: mine ? 'var(--info-bg)' : undefined }}>
              <p>{m.translatedText || m.text}</p>
              {m.translatedText && <p style={{ fontSize: 'var(--fs-caption)', color: 'var(--ink-500)' }}>Original: {m.originalText || m.text}</p>}
            </div>
          );
        })}
        <div ref={endRef} />
        {warning && <p role="alert" className="ss-card" style={{ borderColor: 'var(--warning, #B54708)' }}>{warning}</p>}
        <form onSubmit={send} style={{ display: 'flex', gap: 8 }}>
          <input className="ss-input" aria-label="Message" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Type a message" style={{ flex: 1 }} />
          <PrimaryButton compact type="submit" loading={sending}>Send</PrimaryButton>
        </form>
      </div>
    </div>
  );
}
