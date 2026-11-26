/* oxlint-disable next/no-img-element -- Favicons are remote site-owned assets with a local fallback. */
import { useState } from 'react';
import { Globe as GlobeIcon } from 'lucide-react';

/** Prefer the site's vector favicon, then its conventional raster favicon. */
export function SiteIcon({ url }: { url: string }) {
  const origin = new URL(url).origin;
  return <SiteFavicon key={origin} origin={origin} />;
}

function SiteFavicon({ origin }: { origin: string }) {
  const [attempt, setAttempt] = useState(0);
  const paths = ['/favicon.svg', '/favicon.ico'];
  if (attempt >= paths.length)
    return <GlobeIcon className="size-3.5 shrink-0" aria-hidden="true" />;
  return (
    <img
      src={`${origin}${paths[attempt]}`}
      alt=""
      aria-hidden="true"
      width={14}
      height={14}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className="size-3.5 shrink-0 rounded-[2px] object-contain"
      onError={() => setAttempt((current) => current + 1)}
    />
  );
}
