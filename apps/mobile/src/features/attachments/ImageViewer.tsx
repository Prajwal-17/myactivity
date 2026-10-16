import {
  ActivityIndicator,
  Modal,
  View,
  useWindowDimensions,
} from 'react-native';
import { useState } from 'react';
import { InlineError } from '@/components/ui/feedback';
import { SafeAreaView } from '@/components/ui/safe-area';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { Minus, Plus, RotateCcw, X } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';
import type { Attachment } from '@myactivity/shared/domain';
import { useAttachmentImage } from './use-attachment-image';

export function ImageViewer({
  attachment,
  close,
}: {
  attachment: Attachment;
  close: () => void;
}) {
  const scale = useSharedValue(1);
  const name = attachment.fileName;
  const previousScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const oldX = useSharedValue(0);
  const oldY = useSharedValue(0);
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { source, error } = useAttachmentImage(attachment.id, attempt);
  const pinch = Gesture.Pinch()
    .onStart(() => {
      previousScale.set(scale.get());
    })
    .onUpdate((event) => {
      scale.set(Math.max(1, Math.min(4, previousScale.get() * event.scale)));
    })
    .onEnd(() => {
      if (scale.get() === 1) {
        x.set(0);
        y.set(0);
      }
    });
  const pan = Gesture.Pan()
    .onStart(() => {
      oldX.set(x.get());
      oldY.set(y.get());
    })
    .onUpdate((event) => {
      if (scale.get() <= 1) return;
      const limitX = (width * (scale.get() - 1)) / 2;
      const limitY = (height * (scale.get() - 1)) / 2;
      x.set(
        Math.max(-limitX, Math.min(limitX, oldX.get() + event.translationX)),
      );
      y.set(
        Math.max(-limitY, Math.min(limitY, oldY.get() + event.translationY)),
      );
    });
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { scale: scale.get() },
    ],
  }));
  function reset() {
    scale.set(1);
    x.set(0);
    y.set(0);
  }
  return (
    <Modal
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={close}
      visible
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView className="flex-1 bg-background">
          <View className="flex-row items-center px-4">
            <Text className="min-w-0 flex-1 font-medium" numberOfLines={2}>
              {name}
            </Text>
            <Button
              size="icon"
              variant="ghost"
              accessibilityLabel="Close image"
              onPress={close}
            >
              <X color={colors.foreground} size={20} />
            </Button>
          </View>
          <View className="min-h-0 flex-1 overflow-hidden">
            {source && (
              <GestureDetector gesture={Gesture.Simultaneous(pinch, pan)}>
                <Animated.Image
                  key={attempt}
                  source={source ?? undefined}
                  onLoad={() => setLoaded(true)}
                  onError={() => {
                    setLoaded(true);
                    setFailed(true);
                  }}
                  style={[{ width: '100%', height: '100%' }, style]}
                  resizeMode="contain"
                  accessibilityLabel={name}
                />
              </GestureDetector>
            )}
            {!loaded && !error && (
              <View
                className="absolute inset-0 items-center justify-center gap-3 bg-secondary/40"
                pointerEvents="none"
              >
                <ActivityIndicator
                  size="small"
                  color={colors['primary-text']}
                  accessibilityLabel="Loading image"
                />
                <Text className="text-sm text-muted-foreground">
                  Opening preview…
                </Text>
              </View>
            )}
            {(failed || error) && (
              <View className="absolute inset-5 justify-center">
                <InlineError
                  message="This image could not be opened."
                  retry={() => {
                    setFailed(false);
                    setLoaded(false);
                    setAttempt((value) => value + 1);
                  }}
                />
              </View>
            )}
          </View>
          <View className="flex-row justify-center gap-3 p-4">
            <Button
              size="icon"
              variant="secondary"
              accessibilityLabel="Zoom out"
              onPress={() => {
                scale.set(Math.max(1, scale.get() - 0.5));
                if (scale.get() === 1) reset();
              }}
            >
              <Minus size={20} color={colors.foreground} />
            </Button>
            <Button
              variant="secondary"
              onPress={reset}
              accessibilityLabel="Reset image zoom"
            >
              <RotateCcw size={18} color={colors.foreground} />
              <Text>Reset</Text>
            </Button>
            <Button
              size="icon"
              variant="secondary"
              accessibilityLabel="Zoom in"
              onPress={() => scale.set(Math.min(4, scale.get() + 0.5))}
            >
              <Plus size={20} color={colors.foreground} />
            </Button>
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}
