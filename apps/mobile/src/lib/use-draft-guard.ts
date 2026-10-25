import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { BackHandler, Platform } from 'react-native';
import { useConfirm } from '@/providers/ConfirmDialogProvider';

/** Disable the native removal guard in a committed render before dispatching
 * an approved exit. Dispatching immediately after reset races native screens. */
export function useDraftGuard(
  dirty: boolean,
  busy: boolean,
  fallback: '/(tabs)/week' | '/(tabs)/writing' = '/(tabs)/week',
) {
  const router = useRouter();
  const navigation = useNavigation();
  const confirm = useConfirm();
  const [leaving, setLeaving] = useState(false);
  const exit = useRef<(() => void) | null>(null);
  const back = useCallback(() => {
    if (busy) return;
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  }, [router, busy, fallback]);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          back();
          return true;
        },
      );
      return () => subscription.remove();
    }, [back]),
  );
  usePreventRemove(!leaving && (dirty || busy), ({ data }) => {
    if (busy) return;
    confirm({
      title: 'Discard changes?',
      message: 'Your unsaved changes will be lost.',
      icon: 'discard',
      cancelLabel: 'Keep editing',
      confirmLabel: 'Discard',
      onConfirm: () => {
        exit.current = () => navigation.dispatch(data.action);
        setLeaving(true);
      },
    });
  });
  useEffect(() => {
    if (!leaving) return;
    const frame = requestAnimationFrame(() => exit.current?.());
    return () => cancelAnimationFrame(frame);
  }, [leaving]);
  return {
    cancel: back,
    finish: (
      action: () => void = () => {
        if (router.canGoBack()) router.back();
        else router.replace(fallback);
      },
    ) => {
      exit.current = action;
      setLeaving(true);
    },
  };
}
