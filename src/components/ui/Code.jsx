import React from 'react';

/**
 * Monospace display with explicit slashed-zero OpenType styling for IDs,
 * order numbers, OTPs, and API/share codes (never normal prose numbers).
 */
export function Code({ children, className = '', style, ...props }) {
  return (
    <code className={`code ss-code ${className}`} style={style} {...props}>
      {children}
    </code>
  );
}
