import { useEffect, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { useAuth } from '@/features/auth/auth-context';
import { backend } from '@/lib/config';

/** Private image requests use the current account's headers, never a URL token. */
export function useAttachmentImage(id: string, attempt = 0) {
  const { session } = useAuth();
  const [source, setSource] = useState<ImageSourcePropType | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setSource(null);
    setError(false);
    void session!
      .headers()
      .then((headers) => {
        session!.assertActive();
        if (active)
          setSource({
            uri: `${backend.origin}/api/attachments/${encodeURIComponent(id)}/download`,
            headers,
            cache: 'reload',
          });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [id, session, attempt]);
  return { source, error };
}
