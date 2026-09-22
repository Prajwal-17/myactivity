'use client';
import { useEffect } from 'react';
export function OfflineRegistration() {
  useEffect(() => {
    if (
      !('serviceWorker' in navigator) ||
      process.env.NODE_ENV !== 'production'
    )
      return;
    void navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then(() => navigator.storage?.persist?.())
      .catch((error) => console.error('Offline installation failed', error));
  }, []);
  return null;
}
