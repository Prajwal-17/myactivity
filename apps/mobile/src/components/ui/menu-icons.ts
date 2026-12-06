import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Columns3,
  CornerUpLeft,
  EyeOff,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  Share2,
  ExternalLink,
  CircleCheck,
} from 'lucide-react-native';

export const menuIcons = {
  add: { component: Plus, symbol: 'plus' },
  search: { component: Search, symbol: 'magnifyingglass' },
  open: { component: ExternalLink, symbol: 'arrow.up.right.square.fill' },
  share: { component: Share2, symbol: 'square.and.arrow.up.fill' },
  complete: { component: CircleCheck, symbol: 'checkmark.circle.fill' },
  list: { component: List, symbol: 'list.bullet' },
  board: { component: Columns3, symbol: 'rectangle.split.3x1.fill' },
  completed: { component: EyeOff, symbol: 'eye.slash.fill' },
  edit: { component: Pencil, symbol: 'pencil' },
  up: { component: ArrowUp, symbol: 'arrow.up' },
  down: { component: ArrowDown, symbol: 'arrow.down' },
  delete: { component: Trash2, symbol: 'trash.fill' },
  standalone: { component: CornerUpLeft, symbol: 'arrow.turn.up.left' },
  previous: { component: ArrowLeft, symbol: 'arrow.left' },
  next: { component: ArrowRight, symbol: 'arrow.right' },
  today: { component: CalendarDays, symbol: 'calendar' },
} as const;

export type MenuIcon = keyof typeof menuIcons;
