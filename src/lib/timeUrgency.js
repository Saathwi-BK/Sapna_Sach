const LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  bn: 'bn-IN',
  kn: 'kn-IN',
};

/**
 * Formats time-sensitive deadlines in localized words paired with semantic severity,
 * using Intl.RelativeTimeFormat + Intl.DateTimeFormat and app i18n keys.
 */
export function getUrgencyInfo({ daysDelta, hoursDelta, lang = 'en', t }) {
  const intlLocale = LOCALE_MAP[lang] || 'en-IN';
  const rtf =
    typeof Intl !== 'undefined' && Intl.RelativeTimeFormat
      ? new Intl.RelativeTimeFormat(intlLocale, { numeric: 'auto' })
      : null;

  if (typeof hoursDelta === 'number' && hoursDelta >= 0 && hoursDelta <= 24) {
    const label = t ? t('urgency.expiresHours', { count: hoursDelta }) : `Expires in ${hoursDelta} hrs`;
    const relative = rtf ? rtf.format(hoursDelta, 'hour') : label;
    return {
      label,
      ariaLabel: `${label} (${relative})`,
      severity: hoursDelta <= 6 ? 'warning' : 'info',
    };
  }

  if (typeof daysDelta === 'number') {
    if (daysDelta < 0) {
      const overdue = Math.abs(daysDelta);
      const label = t ? t('urgency.overdueBy', { count: overdue }) : `Overdue by ${overdue} days`;
      return {
        label,
        ariaLabel: label,
        severity: 'error',
      };
    }
    if (daysDelta === 0) {
      const label = t ? t('urgency.dueToday') : 'Due today';
      return {
        label,
        ariaLabel: label,
        severity: 'error',
      };
    }
    if (daysDelta === 1) {
      const label = t ? t('urgency.dueTomorrow') : 'Due tomorrow';
      return {
        label,
        ariaLabel: label,
        severity: 'warning',
      };
    }
    const label = t ? t('urgency.daysLeft', { count: daysDelta }) : `${daysDelta} days left`;
    return {
      label,
      ariaLabel: label,
      severity: daysDelta <= 5 ? 'warning' : 'info',
    };
  }

  return null;
}

export function formatLocalizedDate(isoOrDate, lang = 'en') {
  const intlLocale = LOCALE_MAP[lang] || 'en-IN';
  try {
    const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
    if (Number.isNaN(d.getTime())) return String(isoOrDate);
    return new Intl.DateTimeFormat(intlLocale, { month: 'short', day: 'numeric' }).format(d);
  } catch {
    return String(isoOrDate);
  }
}
