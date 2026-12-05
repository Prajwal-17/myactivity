import { Image, View } from 'react-native';
import { Text } from './ui/text';

export function Logo({ small = false }: { small?: boolean }) {
  const size = small ? 24 : 32;
  return (
    <View
      className="flex-row items-center gap-2.5"
      accessibilityLabel="MyActivity"
    >
      <Image
        source={require('../../assets/icon.png')}
        style={{ width: size, height: size, borderRadius: size * 0.25 }}
        accessible={false}
      />
      <Text
        className={small ? 'font-semibold text-xl' : 'font-semibold text-3xl'}
      >
        MyActivity<Text className="text-primary-text">.</Text>
      </Text>
    </View>
  );
}
