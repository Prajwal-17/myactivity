import type { MenuAction } from '@expo/ui/community/menu';
import type { LucideIcon } from 'lucide-react-native';

export type NativeMenuProps = {
  actions: MenuAction[];
  onAction: (id: string) => void;
  label?: string;
  icon?: LucideIcon;
};
