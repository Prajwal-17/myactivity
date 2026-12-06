import { Browse } from '@/components/ui/filled-icons';
import { destinations } from '@/features/lists/list-destinations';

// The route name stays stable so existing links and navigation history keep working.
export const workspaceHubTab = {
  name: 'lists',
  title: 'Browse',
  color: 'list-all',
  icon: Browse,
} as const;

export const workspaceTabs = [
  { name: 'today', ...destinations.today },
  { name: 'inbox', ...destinations.inbox },
  { name: 'upcoming', ...destinations.upcoming },
  workspaceHubTab,
] as const;
