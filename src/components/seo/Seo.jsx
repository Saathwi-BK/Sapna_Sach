import { useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  FOUNDING_YEAR,
  SITE_NAME,
  SITE_URL,
  SOCIAL_URLS,
  SUPPORT_EMAIL,
} from '../../config/site';

const OG_LOCALE_MAP = {
  en: 'en_IN',
  hi: 'hi_IN',
  ta: 'ta_IN',
  bn: 'bn_IN',
  kn: 'kn_IN',
};

function upsertMeta(attrName, attrValue, content) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel, href) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function buildBaseSchemas() {
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
  };
  if (SUPPORT_EMAIL) org.email = SUPPORT_EMAIL;
  if (FOUNDING_YEAR) org.foundingDate = FOUNDING_YEAR;
  if (Array.isArray(SOCIAL_URLS) && SOCIAL_URLS.length > 0) {
    org.sameAs = SOCIAL_URLS;
  }

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: ['en', 'hi', 'ta', 'bn', 'kn'],
  };

  return [org, website];
}

export function buildWebAppSchema(description) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SITE_NAME,
    url: SITE_URL,
    description: description || DEFAULT_DESCRIPTION,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
    },
  };
}

export function buildShopSchema(seller, listings = [], realReviews = []) {
  if (!seller || seller.isDemo) return null;
  const slug = seller.slug || seller.id;
  const shopUrl = `${SITE_URL}/shop/${slug}`;
  const isBakery = (seller.categories || []).some((c) => c.toLowerCase().includes('bak'));
  const schema = {
    '@context': 'https://schema.org',
    '@type': isBakery ? 'Bakery' : 'LocalBusiness',
    name: seller.shopName,
    description: seller.story || `${seller.shopName} on ${SITE_NAME}`,
    url: shopUrl,
  };
  if (listings[0]?.photoUrl && !listings[0].photoUrl.startsWith('data:')) {
    schema.image = listings[0].photoUrl;
  }
  if (seller.publicPhone && seller.phone) {
    schema.telephone = seller.phone;
  }
  if (seller.city) {
    schema.areaServed = { '@type': 'City', name: seller.city };
  }
  if (seller.address) {
    schema.address = { '@type': 'PostalAddress', streetAddress: seller.address };
  }
  if (typeof seller.lat === 'number' && typeof seller.lng === 'number' && seller.shareExactGeo) {
    schema.geo = {
      '@type': 'GeoCoordinates',
      latitude: seller.lat,
      longitude: seller.lng,
    };
  }
  if (realReviews.length > 0) {
    const sum = realReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number((sum / realReviews.length).toFixed(1)),
      reviewCount: realReviews.length,
    };
  }
  return schema;
}

/**
 * Reusable per-page <Seo /> component (Section 2 & 5).
 * Synchronizes title, description, canonical, robots, Open Graph, Twitter Card, and JSON-LD.
 */
export function Seo({
  title,
  description = DEFAULT_DESCRIPTION,
  canonicalPath = '/',
  ogImage = DEFAULT_OG_IMAGE,
  ogImageAlt,
  type = 'website',
  noindex = false,
  jsonLd = [],
}) {
  const { state } = useApp();
  const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  const canonicalUrl = `${SITE_URL}${cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '')}`;
  const fullTitle = title || `${SITE_NAME} | Your skill. Your dream. Your business.`;
  const ogLocale = OG_LOCALE_MAP[state.lang] || 'en_IN';

  const schemas = noindex
    ? []
    : [...buildBaseSchemas(), ...(Array.isArray(jsonLd) ? jsonLd : [jsonLd]).filter(Boolean)];
  const schemaText = JSON.stringify(schemas);

  useEffect(() => {
    document.title = fullTitle;
    document.documentElement.lang = state.lang || 'en';
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow');
    upsertLink('canonical', canonicalUrl);

    if (!noindex) {
      upsertMeta('property', 'og:title', fullTitle);
      upsertMeta('property', 'og:description', description);
      upsertMeta('property', 'og:url', canonicalUrl);
      upsertMeta('property', 'og:type', type);
      upsertMeta('property', 'og:site_name', SITE_NAME);
      upsertMeta('property', 'og:image', ogImage);
      upsertMeta('property', 'og:image:width', '1200');
      upsertMeta('property', 'og:image:height', '630');
      upsertMeta('property', 'og:image:alt', ogImageAlt || fullTitle);
      upsertMeta('property', 'og:locale', ogLocale);

      upsertMeta('name', 'twitter:card', 'summary_large_image');
      upsertMeta('name', 'twitter:title', fullTitle);
      upsertMeta('name', 'twitter:description', description);
      upsertMeta('name', 'twitter:image', ogImage);
    }

    const oldScripts = document.head.querySelectorAll('script[data-sapne-seo="true"]');
    oldScripts.forEach((s) => s.remove());
    schemas.forEach((item) => {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-sapne-seo', 'true');
      script.textContent = JSON.stringify(item);
      document.head.appendChild(script);
    });
  }, [fullTitle, description, canonicalUrl, ogImage, ogImageAlt, type, noindex, ogLocale, state.lang, schemaText]);

  return null;
}
