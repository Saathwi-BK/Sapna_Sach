import React, { useState } from 'react';
import { CheckCircle2, ChevronRight, Clock, PackageCheck, RefreshCw, Star } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { syncOrderStatus } from '../../lib/mockApi';
import {
  DemoDataChip,
  EmptyState,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Buttons';
import { Code } from '../../components/ui/Code';
import { MiddleTruncate } from '../../components/ui/MiddleTruncate';
import { useCelebrate } from '../../components/ui/CelebrationLayer';
import { MicButton } from '../../components/voice/VoiceControls';
import { Seo } from '../../components/seo/Seo';

const ORDER_FLOW = ['Placed', 'Accepted', 'Preparing', 'Ready', 'Delivered'];

export function OrderTimeline({ order }) {
  const currentIdx = Math.max(0, ORDER_FLOW.indexOf(order.status));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {ORDER_FLOW.map((st, idx) => {
        const done = idx <= currentIdx;
        const entry = (order.statusHistory || []).find((h) => h.status === st);
        return (
          <div key={st} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: 99,
                background: done ? 'var(--success)' : 'var(--cream-50)',
                border: done ? 'none' : '1.5px solid var(--line)',
                color: done ? '#FFFFFF' : 'var(--ink-500)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {done ? <CheckCircle2 size={16} /> : <Clock size={14} />}
            </span>
            <span style={{ fontWeight: done ? 700 : 500, flex: 1, color: 'var(--indigo-900)' }}>{st}</span>
            {entry && <span style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{entry.at}</span>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * F11: Order list
 */
export function OrdersListPage() {
  const { state, t } = useApp();
  const navigate = useNavigate();
  const orders = state.orders || [];

  return (
    <div>
      <Seo title={`${t('orders.title')} | Sapne Sach`} canonicalPath="/orders" noindex />
      <PageHeader title={t('orders.title')} backTo="/me" rightSlot={<DemoDataChip />} />
      <div className="page-pad">
        {orders.length === 0 ? (
          <EmptyState
            message={t('orders.empty')}
            actionLabel={t('nav.market')}
            onAction={() => navigate('/market')}
          />
        ) : (
          orders.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => navigate(`/orders/${order.id}`)}
              className="ss-card ss-card-interactive"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, textAlign: 'left' }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span
                    className={`ss-chip ${order.status === 'Delivered' ? 'ss-chip-success' : 'ss-chip-saffron'}`}
                    style={{ minHeight: 26, fontSize: 'var(--fs-caption)' }}
                  >
                    {order.status === 'Delivered' ? (
                      <CheckCircle2 size={14} aria-hidden="true" />
                    ) : (
                      <Clock size={14} aria-hidden="true" />
                    )}
                    <span>{order.status}</span>
                  </span>
                  {order.isDemo && <DemoDataChip />}
                  <Code style={{ color: 'var(--ink-500)' }}>#{order.id}</Code>
                </div>
                <strong style={{ color: 'var(--indigo-900)' }}>{order.item}</strong>
                <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
                  {order.sellerName} · ₹{order.price}
                </p>
              </div>
              <ChevronRight size={20} color="var(--ink-500)" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/**
 * F11 + F10 + F13: Order detail, status update, Reorder, and Voice Review launch
 */
export function OrderDetailPage() {
  const { orderId } = useParams();
  const { state, advanceOrderStatus, createOffer, showToast, t } = useApp();
  const navigate = useNavigate();

  const order = (state.orders || []).find((o) => o.id === orderId) || state.orders?.[0];
  if (!order) return null;

  const currIdx = ORDER_FLOW.indexOf(order.status);
  const nextStatus = currIdx >= 0 && currIdx < ORDER_FLOW.length - 1 ? ORDER_FLOW[currIdx + 1] : null;

  const handleAdvance = async () => {
    if (!nextStatus) return;
    advanceOrderStatus(order.id, nextStatus);
    await syncOrderStatus(order.id, nextStatus);
    showToast(`Order marked as ${nextStatus}!`);
  };

  return (
    <div>
      <Seo title={`${order.item} | Sapne Sach`} canonicalPath={`/orders/${order.id}`} noindex />
      <PageHeader title={order.item} backTo="/orders" />
      <div className="page-pad">
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 'var(--fs-h2)', color: 'var(--indigo-700)' }}>₹{order.price}</strong>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Code style={{ color: 'var(--ink-500)' }}>
                <MiddleTruncate text={`#${order.id}`} tailLength={8} />
              </Code>
              <span className="ss-chip ss-chip-saffron">{order.status}</span>
            </div>
          </div>
          <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>
            {order.buyerName} → {order.sellerName}
          </p>
        </div>

        <div className="ss-card">
          <h2 style={{ fontSize: 'var(--fs-h2)', marginBottom: 12 }}>Order timeline</h2>
          <OrderTimeline order={order} />
        </div>

        {nextStatus && (
          <PrimaryButton icon={PackageCheck} onClick={handleAdvance}>
            {t('orders.markNext', { status: nextStatus })}
          </PrimaryButton>
        )}

        {order.dealId && (
          <SecondaryButton onClick={() => navigate(`/disputes?deal=${order.dealId}`)}>
            Problem with this order?
          </SecondaryButton>
        )}

        {order.status === 'Delivered' && (
          <>
            <PrimaryButton icon={Star} onClick={() => navigate(`/review/${order.id}`)}>
              {t('voiceReview.title')}
            </PrimaryButton>
            <SecondaryButton
              icon={RefreshCw}
              onClick={() => {
                createOffer({
                  listingId: order.listingId,
                  listingTitle: order.item,
                  listedPrice: order.price,
                  fromId: order.buyerId,
                  fromName: order.buyerName,
                  toId: order.sellerId,
                  toUserId: order.sellerUserId,
                  toName: order.sellerName,
                  price: order.price,
                  note: 'Order again',
                });
                showToast('Order again request sent!');
                navigate('/market?tab=offers');
              }}
            >
              {t('saved.orderAgain')}
            </SecondaryButton>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * F13: Voice review after Delivered
 */
export function VoiceReviewPage() {
  const { orderId } = useParams();
  const { state, addReview, showToast, t } = useApp();
  const celebrate = useCelebrate();
  const navigate = useNavigate();

  const order = (state.orders || []).find((o) => o.id === orderId) || state.orders?.[0];
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');

  const handleSubmit = (voiceText) => {
    addReview({
      orderId: order?.id,
      sellerId: order?.sellerId || 'seller-lakshmi',
      author: state.user?.name || 'Ramesh Verma',
      rating: stars,
      voiceTranscript: voiceText || text,
      originalLang: state.lang,
      text: voiceText || text || `${stars}-star rating`,
    });
    if (stars >= 5) {
      celebrate('review', t('celebrate.review'));
    } else {
      showToast('Thank you for your review!');
    }
    const targetSeller = state.sellers.find((s) => s.id === order?.sellerId);
    navigate(`/shop/${targetSeller?.slug || order?.sellerId || 'lakshmi-home-bakes'}`);
  };

  return (
    <div>
      <Seo title={`${t('voiceReview.title')} | Sapne Sach`} canonicalPath={`/review/${order?.id || 'order'}`} noindex />
      <PageHeader title={t('voiceReview.title')} backTo={-1} />
      <div className="page-pad">
        <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
          <strong style={{ color: 'var(--indigo-900)' }}>{order?.sellerName || 'Shop'}</strong>
          <div style={{ display: 'flex', gap: 8 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStars(n)}
                className="ss-chip"
                style={{ minWidth: 50, minHeight: 50, justifyContent: 'center' }}
                aria-label={`${n} stars`}
              >
                <Star size={24} fill={n <= stars ? '#F59E0B' : 'none'} color="#F59E0B" />
              </button>
            ))}
          </div>
          <MicButton
            value={text}
            onChange={setText}
            suggestions={['Fresh taste & neat packing!', 'Delivered right on time']}
          />
          <PrimaryButton icon={Star} onClick={() => handleSubmit(text)}>
            {t('voiceReview.submit')}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
