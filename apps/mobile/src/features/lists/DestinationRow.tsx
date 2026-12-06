import { NavigationRow } from '@/components/ui/NavigationRow';
import type { SymbolProps } from '@/components/ui/filled-icons';
import { useTheme } from '@/providers/ThemeProvider';
import type { DestinationColor } from './list-destinations';

export function DestinationRow({
  title,
  icon: Icon,
  color,
  ...row
}: {
  title: string;
  icon: React.ComponentType<SymbolProps>;
  color: DestinationColor;
  detail?: string;
  showChevron?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <NavigationRow
      {...row}
      title={title}
      leading={<Icon size={21} color={colors[color]} />}
    />
  );
}
