import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export type AssetKind = 'hero' | 'wizards' | 'spells' | 'elements' | 'infusions' | 'relics';

/** Pfad zu einem Asset unter public/assets/. Das Hero-Bild heißt immer `key-art`. */
export function assetUrl(kind: AssetKind, id: string): string {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return `${base}assets/${kind}/${encodeURIComponent(id)}.webp`;
}

interface AssetImageProps {
  src: string;
  /** Leer lassen, wenn das Bild nur dekorativ ist. */
  alt?: string;
  /** Wird angezeigt, solange das Bild lädt, fehlt oder fehlerhaft ist. */
  fallback: ReactNode;
  className?: string;
  imgClassName?: string;
}

type Status = 'loading' | 'ok' | 'error';

/** Bild mit gestaltetem Fallback: nie eine leere Box, nie ein kaputtes <img>. */
export function AssetImage({ src, alt = '', fallback, className = '', imgClassName = '' }: AssetImageProps) {
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    setStatus('loading');
  }, [src]);

  // Bereits gecachte Bilder haben `complete` gesetzt, bevor React onLoad bindet.
  const attach = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth > 0) setStatus('ok');
  }, []);

  return (
    <span className={`relative inline-block overflow-hidden ${className}`}>
      {status !== 'ok' ? <span className="absolute inset-0 flex items-center justify-center">{fallback}</span> : null}
      {status !== 'error' ? (
        <img
          ref={attach}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setStatus('ok')}
          onError={() => setStatus('error')}
          className={`h-full w-full object-cover transition-opacity duration-300 ${status === 'ok' ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
        />
      ) : null}
    </span>
  );
}