import React from 'react';

/**
 * Truncates long filenames, links, or IDs in the middle while preserving the
 * trailing version/extension (default last 9 characters) so variants like
 * "..._v1.pdf" and "..._v2.pdf" remain distinguishable.
 */
export function MiddleTruncate({
  text = '',
  tailLength = 9,
  className = '',
  style,
}) {
  const value = String(text ?? '');
  if (!value) return null;

  if (value.length <= tailLength + 3) {
    return (
      <span className={`ss-mid-trunc ${className}`} title={value} aria-label={value} style={style}>
        <span>{value}</span>
      </span>
    );
  }

  const head = value.slice(0, -tailLength);
  const tail = value.slice(-tailLength);

  return (
    <span className={`ss-mid-trunc ${className}`} title={value} aria-label={value} style={style}>
      <span className="ss-mid-trunc-head">{head}</span>
      <span className="ss-mid-trunc-tail">{tail}</span>
    </span>
  );
}
