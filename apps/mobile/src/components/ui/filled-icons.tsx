import type { Icon, IconProps } from 'phosphor-react-native';
import { ArchiveIcon } from 'phosphor-react-native/src/icons/Archive';
import { CalendarDotsIcon } from 'phosphor-react-native/src/icons/CalendarDots';
import { FoldersIcon } from 'phosphor-react-native/src/icons/Folders';
import { FolderIcon } from 'phosphor-react-native/src/icons/Folder';
import { FolderOpenIcon } from 'phosphor-react-native/src/icons/FolderOpen';
import { TrayIcon } from 'phosphor-react-native/src/icons/Tray';
import { StackIcon } from 'phosphor-react-native/src/icons/Stack';
import { ClipboardTextIcon } from 'phosphor-react-native/src/icons/ClipboardText';
import { SquaresFourIcon } from 'phosphor-react-native/src/icons/SquaresFour';
import { CheckSquareIcon } from 'phosphor-react-native/src/icons/CheckSquare';
import { StarIcon } from 'phosphor-react-native/src/icons/Star';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
import { CalendarXIcon } from 'phosphor-react-native/src/icons/CalendarX';
import { ListBulletsIcon } from 'phosphor-react-native/src/icons/ListBullets';
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon';

// Filled silhouettes identify destinations and status. Controls use Lucide strokes.
export type SymbolProps = Pick<IconProps, 'size' | 'color'>;

function filled(Glyph: Icon) {
  return function FilledSymbol(props: SymbolProps) {
    return <Glyph {...props} weight="fill" />;
  };
}

export const Archive = filled(ArchiveIcon);
export const CalendarDays = filled(CalendarDotsIcon);
export const Folder = filled(FolderIcon);
export const FolderOpen = filled(FolderOpenIcon);
export const Folders = filled(FoldersIcon);
export const Inbox = filled(TrayIcon);
export const Layers = filled(StackIcon);
export const ListTodo = filled(ClipboardTextIcon);
export const Browse = filled(SquaresFourIcon);
export const SquareCheck = filled(CheckSquareIcon);
export const Star = filled(StarIcon);
export const Trash2 = filled(TrashIcon);
export const WarningCircle = filled(WarningCircleIcon);
export const CalendarX = filled(CalendarXIcon);
export const ListBullets = filled(ListBulletsIcon);
export const Moon = filled(MoonIcon);
