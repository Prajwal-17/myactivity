import { View } from 'react-native';
import { UserRound } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/providers/ThemeProvider';

export function ProfileAvatar({
  email,
  size = 36,
}: {
  email?: string;
  size?: number;
}) {
  const { colors } = useTheme();
  const initial = Array.from(email?.trim() ?? '')[0]?.toLocaleUpperCase();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.secondary,
      }}
    >
      {initial ? (
        <Text className="font-semibold" style={{ fontSize: size * 0.4 }}>
          {initial}
        </Text>
      ) : (
        <UserRound
          size={size * 0.52}
          color={colors.foreground}
          strokeWidth={1.7}
        />
      )}
    </View>
  );
}
