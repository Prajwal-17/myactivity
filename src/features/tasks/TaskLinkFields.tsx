import { taskTitleParts } from '@/src/lib/task-links';
import { Input } from '@/src/components/ui/input';

export function TaskLinkFields({
  title,
  onChange,
}: {
  title: string;
  onChange: (title: string) => void;
}) {
  const links = taskTitleParts(title).filter((part) => part.url);
  if (!links.length) return null;
  return (
    <div className="mt-3 space-y-2" aria-label="Task links">
      {links.map((link, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <Input
            aria-label={`Link ${index + 1} label`}
            value={link.label}
            placeholder="Link label"
            className="h-8 w-36 border-border bg-transparent text-xs shadow-none"
            onChange={(event) => {
              const label = event.target.value.replace(/[\]\n[]/g, '');
              const next =
                title.slice(0, link.start) +
                `[${label || 'Link'}](${link.url})` +
                title.slice(link.end);
              if (next.length <= 300) onChange(next);
            }}
          />
          <span
            className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
            title={link.url}
          >
            {link.url}
          </span>
        </div>
      ))}
    </div>
  );
}
