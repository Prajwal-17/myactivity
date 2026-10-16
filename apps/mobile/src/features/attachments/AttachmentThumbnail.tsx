import { useState } from 'react';
import { Image, View } from 'react-native';
import { ImageIcon } from 'lucide-react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { useAttachmentImage } from './use-attachment-image';

export function AttachmentThumbnail({ id }: { id: string }) {
  const { source } = useAttachmentImage(id);
  const [failed, setFailed] = useState(false);
  const { colors } = useTheme();
  return (
    <View className="size-10 items-center justify-center overflow-hidden rounded-lg bg-secondary">
      {source && !failed ? (
        <Image
          source={source}
          style={{ width: 40, height: 40 }}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessible={false}
        />
      ) : (
        <ImageIcon size={18} color={colors['muted-foreground']} />
      )}
    </View>
  );
}
