import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SITE_URL } from '../../config/site';

export function buildBreadcrumbJsonLd(items = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: `${SITE_URL}${item.to}`,
    })),
  };
}

/**
 * Accessible breadcrumb trail matching BreadcrumbList JSON-LD (Section 4.2).
 */
export function Breadcrumbs({ items = [] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" style={{ padding: '4px 16px 0' }}>
      <ol
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 4,
          fontSize: 'var(--fs-caption)',
          fontWeight: 500,
          color: 'var(--ink-500)',
        }}
      >
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.to}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {idx > 0 && <ChevronRight size={14} aria-hidden="true" />}
              {isLast ? (
                <span aria-current="page" style={{ fontWeight: 700, color: 'var(--indigo-900)' }}>
                  {item.label}
                </span>
              ) : (
                <Link to={item.to} style={{ color: 'var(--indigo-700)', fontWeight: 600, textDecoration: 'none' }}>
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
