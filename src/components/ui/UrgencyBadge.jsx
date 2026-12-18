import React from 'react';
import { AlertCircle, AlertTriangle, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getUrgencyInfo } from '../../lib/timeUrgency';

/**
 * Accessible urgency indicator showing words + icon + warm status token colour
 * (never colour alone; satisfies Items 11 & 17).
 */
export function UrgencyBadge({ daysDelta, hoursDelta, customLabel, style }) {
  const { state, t } = useApp();
  const info = getUrgencyInfo({ daysDelta, hoursDelta, lang: state.lang, t });
  if (!info && !customLabel) return null;

  const severity = info?.severity || 'warning';
  const label = customLabel || info.label;
  const ariaLabel = info?.ariaLabel || label;

  const chipClass =
    severity === 'error'
      ? 'ss-chip-danger'
      : severity === 'info'
      ? 'ss-chip-indigo'
      : 'ss-chip-warning';

  const Icon =
    severity === 'error' ? AlertCircle : severity === 'info' ? Clock : AlertTriangle;

  return (
    <span
      className={`ss-chip ${chipClass}`}
      aria-label={ariaLabel}
      style={{ minHeight: 28, fontSize: 'var(--fs-caption)', ...style }}
    >
      <Icon size={14} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
