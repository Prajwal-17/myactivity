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
  NotebookPen,
  Pencil,
  Trash2,
  Share2,
  ExternalLink,
  CircleCheck,
} from 'lucide-react-native';

export const menuIcons = {
  open: { component: ExternalLink, symbol: 'arrow.up.right.square' },
  share: { component: Share2, symbol: 'square.and.arrow.up' },
  complete: { component: CircleCheck, symbol: 'checkmark.circle' },
  list: { component: List, symbol: 'list.bullet' },
  board: { component: Columns3, symbol: 'rectangle.split.3x1' },
  completed: { component: EyeOff, symbol: 'eye.slash' },
  edit: { component: Pencil, symbol: 'pencil' },
  up: { component: ArrowUp, symbol: 'arrow.up' },
  down: { component: ArrowDown, symbol: 'arrow.down' },
  delete: { component: Trash2, symbol: 'trash' },
  standalone: { component: CornerUpLeft, symbol: 'arrow.turn.up.left' },
  previous: { component: ArrowLeft, symbol: 'arrow.left' },
  next: { component: ArrowRight, symbol: 'arrow.right' },
  today: { component: CalendarDays, symbol: 'calendar' },
  plan: { component: List, symbol: 'checklist' },
  review: { component: NotebookPen, symbol: 'square.and.pencil' },
} as const;

export type MenuIcon = keyof typeof menuIcons;
