import React, { useEffect, useRef, useState } from 'react';

/**
 * Flash-free image surface (Item 15):
 * Reserves dimensions/aspect ratio with a warm tint, keeps the previous image
 * visible until the next source finishes loading & decoding via img.decode(),
 * crossfades using GPU opacity (180ms), and preloads upcoming sources.
 */
export function CrossfadeImage({
  src,
  alt = '',
  width,
  height,
  aspectRatio,
  loading = 'lazy',
  fetchPriority,
  bgTint = 'var(--saffron-100)',
  preloadSrcs = [],
  className = '',
  style,
  imgStyle,
}) {
  const [displayedSrc, setDisplayedSrc] = useState(src);
  const [incomingSrc, setIncomingSrc] = useState(null);
  const [incomingVisible, setIncomingVisible] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!src || src === displayedSrc) return undefined;
    let cancelled = false;
    let finishTimer;

    const loader = new Image();
    if (/^https?:/i.test(src)) {
      loader.crossOrigin = 'anonymous';
    }
    loader.src = src;

    const reveal = () => {
      if (cancelled || !mountedRef.current) return;
      setIncomingSrc(src);
      requestAnimationFrame(() => {
        if (cancelled || !mountedRef.current) return;
        setIncomingVisible(true);
        finishTimer = setTimeout(() => {
          if (cancelled || !mountedRef.current) return;
          setDisplayedSrc(src);
          setIncomingSrc(null);
          setIncomingVisible(false);
        }, 190);
      });
    };

    if (typeof loader.decode === 'function') {
      loader.decode().then(reveal).catch(() => {
        if (loader.complete) reveal();
        else loader.onload = reveal;
      });
    } else {
      loader.onload = reveal;
    }

    return () => {
      cancelled = true;
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [src, displayedSrc]);

  useEffect(() => {
    if (!preloadSrcs?.length) return;
    preloadSrcs.forEach((u) => {
      if (!u) return;
      const p = new Image();
      p.src = u;
    });
  }, [preloadSrcs]);

  return (
    <div
      className={`ss-overlap-group ${className}`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: bgTint,
        aspectRatio,
        width: '100%',
        ...style,
      }}
    >
      {displayedSrc && (
        <img
          src={displayedSrc}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          fetchPriority={fetchPriority}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            ...imgStyle,
          }}
        />
      )}
      {incomingSrc && (
        <img
          src={incomingSrc}
          alt={alt}
          width={width}
          height={height}
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            opacity: incomingVisible ? 1 : 0,
            transition: 'opacity 180ms var(--ease-out)',
            ...imgStyle,
          }}
        />
      )}
    </div>
  );
}
