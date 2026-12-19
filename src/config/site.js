/**
 * Central site configuration for Sapne Sach (Section 1.1 & Ground Rule #2).
 * Update VERCEL_HOST / CUSTOM_DOMAIN and optional metadata here when deploying.
 */

export const VERCEL_HOST = 'sapna-sach.vercel.app';
export const CUSTOM_DOMAIN = ''; // Fill in your custom apex domain (e.g. 'sapnesach.in') once connected
export const CANONICAL_HOST = CUSTOM_DOMAIN || VERCEL_HOST;

const envUrl =
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SITE_URL
    ? String(import.meta.env.VITE_SITE_URL).replace(/\/+$/, '')
    : '';

export const SITE_URL = envUrl || `https://${CANONICAL_HOST}`;
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '');
export const SITE_NAME = 'Sapne Sach';
export const SITE_TAGLINE = 'Your skill. Your dream. Your business.';
export const DEFAULT_DESCRIPTION =
  'Turn your skill into a business and connect with local buyers and suppliers in English, Hindi, Tamil, and Bengali — voice-first and simple.';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`;

export const SUPPORTED_LOCALES = ['en', 'hi', 'ta', 'bn', 'kn'];

// Optional organization fields (leave empty string / empty array if not applicable; never fabricated)
export const SUPPORT_EMAIL = '';
export const BUSINESS_ADDRESS = '';
export const PUBLIC_PHONE = '';
export const FOUNDING_YEAR = '';
export const SOCIAL_URLS = [];
