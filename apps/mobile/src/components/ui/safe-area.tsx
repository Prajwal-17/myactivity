import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

// Third-party native views need an adapter: otherwise flex and background
// classNames never reach the safe-area view on a phone.
export const SafeAreaView = withUniwind(NativeSafeAreaView);
