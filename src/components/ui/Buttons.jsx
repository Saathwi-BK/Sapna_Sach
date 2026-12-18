import React from 'react';
import { AlertCircle, ArrowLeft, Info, Loader2, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { EmptyIllustration } from './BrandMark';

export function PrimaryButton({
  children,
  icon: Icon,
  loading = false,
  compact = false,
  className = '',
  ...props
}) {
  return (
    <button
      type="button"
      className={`ss-btn ss-btn-primary ${compact ? 'ss-btn-compact' : ''} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 size={20} className="spin" /> : Icon ? <Icon size={20} /> : null}
      <span>{children}</span>
    </button>
  );
}

export function SecondaryButton({
  children,
  icon: Icon,
  compact = false,
  className = '',
  ...props
}) {
  return (
    <button
      type="button"
      className={`ss-btn ss-btn-secondary ${compact ? 'ss-btn-compact' : ''} ${className}`}
      {...props}
    >
      {Icon && <Icon size={19} />}
      <span>{children}</span>
    </button>
  );
}

export function DemoDataChip({ simulated = false }) {
  const { t } = useApp();
  return (
    <span className="ss-chip ss-chip-demo">
      <Info size={13} aria-hidden="true" />
      <span>{simulated ? t('common.simulated') : t('common.demoData')}</span>
    </span>
  );
}

export function AIChip({ label }) {
  const { t } = useApp();
  return (
    <span className="ss-chip ss-chip-indigo" style={{ minHeight: 28, padding: '2px 10px', fontSize: 'var(--fs-caption)' }}>
      <Sparkles size={14} />
      <span>{label || t('common.aiTag')}</span>
    </span>
  );
}

export function EstimateChip({ label }) {
  const { t } = useApp();
  return (
    <span className="ss-chip ss-chip-warning" style={{ minHeight: 28, padding: '2px 10px', fontSize: 'var(--fs-caption)' }}>
      <AlertCircle size={14} aria-hidden="true" />
      <span>{label || t('common.estimateTag')}</span>
    </span>
  );
}

export function AIBox({ title, children, speakText, onEdit, isEstimate = false }) {
  const { t } = useApp();
  return (
    <div
      className="ss-card"
      style={{
        background: 'var(--info-bg)',
        borderColor: 'var(--info-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
      role="region"
      aria-live="polite"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <AIChip />
          {isEstimate && <EstimateChip />}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {speakText && <InlineSpeak text={speakText} />}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="ss-chip"
              style={{ minHeight: 36, fontSize: 'var(--fs-caption)' }}
            >
              {t('common.edit')}
            </button>
          )}
        </div>
      </div>
      {title && (
        <strong style={{ color: 'var(--indigo-900)', fontFamily: 'var(--font-heading)', fontSize: 'var(--fs-body)' }}>
          {title}
        </strong>
      )}
      <div>{children}</div>
    </div>
  );
}

export function InlineSpeak({ text, langOverride }) {
  const { state, t } = useApp();
  const [speaking, setSpeaking] = React.useState(false);

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }

  const toggle = () => {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = `${langOverride || state.lang}-IN`;
      utter.rate = 0.95;
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={speaking ? t('common.stopSpeak') : t('common.speak')}
      className="ss-chip"
      style={{
        minHeight: 40,
        minWidth: 40,
        padding: '4px 10px',
        flexShrink: 0,
        width: 'fit-content',
        maxWidth: '100%',
        whiteSpace: 'nowrap',
        background: speaking ? 'var(--saffron-100)' : 'var(--white)',
        borderColor: speaking ? 'var(--saffron-500)' : 'var(--line)',
        color: 'var(--indigo-700)',
      }}
    >
      {speaking ? <VolumeX size={17} style={{ flexShrink: 0 }} /> : <Volume2 size={17} style={{ flexShrink: 0 }} />}
      <span style={{ fontSize: 'var(--fs-caption)' }}>{speaking ? t('common.stopSpeak') : t('common.speak')}</span>
    </button>
  );
}

export function PageHeader({ title, subtitle, backTo, rightSlot }) {
  const navigate = useNavigate();
  const { t } = useApp();

  return (
    <header className="ss-page-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flex: '1 1 180px', minWidth: 0 }}>
        {backTo && (
          <button
            type="button"
            onClick={() => (backTo === -1 ? navigate(-1) : navigate(backTo))}
            aria-label={t('common.back')}
            className="ss-chip"
            style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', padding: 0, flexShrink: 0 }}
          >
            <ArrowLeft size={22} color="#1E1B4B" />
          </button>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1 style={{ fontSize: 'var(--fs-h1)', lineHeight: 'var(--lh-h1)', wordBreak: 'break-word' }}>{title}</h1>
          {subtitle && (
            <p style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)', lineHeight: 'var(--lh-caption)' }}>{subtitle}</p>
          )}
        </div>
      </div>
      {rightSlot}
    </header>
  );
}

export function BottomSheet({ open, onClose, title, children }) {
  const { t } = useApp();
  const sheetRef = React.useRef(null);
  const prevFocusRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;
    prevFocusRef.current = document.activeElement;
    const focusTimer = setTimeout(() => sheetRef.current?.focus(), 10);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocusRef.current && typeof prevFocusRef.current.focus === 'function') {
        prevFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="ss-sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div
        ref={sheetRef}
        tabIndex={-1}
        className="ss-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: 'var(--fs-h2)' }}>{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="ss-chip"
            style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', padding: 0 }}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ message, actionLabel, onAction }) {
  return (
    <div className="ss-card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 24 }}>
      <EmptyIllustration />
      <p style={{ color: 'var(--ink-700)', maxWidth: 280 }}>{message}</p>
      {actionLabel && onAction && (
        <PrimaryButton compact onClick={onAction}>
          {actionLabel}
        </PrimaryButton>
      )}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="ss-skeleton" style={{ height: 140, width: '100%' }} />
      <div className="ss-skeleton" style={{ height: 22, width: '75%' }} />
      <div className="ss-skeleton" style={{ height: 16, width: '45%' }} />
    </div>
  );
}

export function ConfettiBurst({ show }) {
  if (!show) return null;
  const colors = ['#F59E0B', '#3730A3', '#2B7549', '#D97706', '#FEF3C7'];
  return (
    <div
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 80 }}
    >
      {Array.from({ length: 18 }).map((_, idx) => (
        <span
          key={idx}
          className="ss-confetti-piece"
          style={{
            left: `${5 + idx * 5.2}%`,
            top: `${(idx % 3) * 14}px`,
            background: colors[idx % colors.length],
            animationDelay: `${(idx % 5) * 70}ms`,
          }}
        />
      ))}
    </div>
  );
}
