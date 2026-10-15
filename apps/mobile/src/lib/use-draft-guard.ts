import { useEffect, useRef, useState } from 'react';
import { useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Alert } from './alert';

/** Disable the native removal guard in a committed render before dispatching
 * an approved exit. Dispatching immediately after reset races native screens. */
export function useDraftGuard(dirty: boolean, busy: boolean) {
  const router = useRouter();
  const navigation = useNavigation();
  const [leaving, setLeaving] = useState(false);
  const exit = useRef<(() => void) | null>(null);
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/week');
  };
  usePreventRemove(!leaving && (dirty || busy), ({ data }) => {
    if (busy) return;
    Alert.alert('Discard unsaved changes?', 'Your draft has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          exit.current = () => navigation.dispatch(data.action);
          setLeaving(true);
        },
      },
    ]);
  });
  useEffect(() => {
    if (!leaving) return;
    const frame = requestAnimationFrame(() => exit.current?.());
    return () => cancelAnimationFrame(frame);
  }, [leaving]);
  return {
    cancel: back,
    finish: (action: () => void = back) => {
      exit.current = action;
      setLeaving(true);
    },
  };
}
