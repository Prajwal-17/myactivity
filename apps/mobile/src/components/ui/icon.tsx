import type { LucideIcon, LucideProps } from 'lucide-react-native';
import { withUniwind } from 'uniwind';
function BaseIcon({
  as: Component,
  ...props
}: LucideProps & { as: LucideIcon }) {
  return <Component {...props} />;
}
export const Icon = withUniwind(BaseIcon);
