import type { MenuAction as ExpoMenuAction } from '@expo/ui/community/menu';
import type { LucideIcon } from 'lucide-react-native';
import type { MenuIcon } from './menu-icons';

export type MenuAction = Omit<ExpoMenuAction, 'subactions'> & {
  icon?: MenuIcon;
  subactions?: MenuAction[];
};

export type NativeMenuProps = {
  actions: MenuAction[];
  onAction: (id: string) => void;
  label?: string;
  icon?: LucideIcon;
  rounded?: boolean;
};
