import { motion } from 'motion/react';

type DropEdge = 'before' | 'after';
type DropIndent = 'task' | 'subtask' | 'parent' | 'inside';

const insets: Record<DropIndent, string> = {
  task: 'left-0 right-0',
  subtask: 'left-0 w-[min(66%,240px)]',
  parent: 'left-[var(--subtask-drop-left)] right-[var(--subtask-drop-right)]',
  inside: 'left-[42px] w-[min(52%,220px)]',
};

export function DropIndicator({
  edge,
  indent = 'task',
}: {
  edge: DropEdge;
  indent?: DropIndent;
}) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, scaleX: 0.7 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
      className={`pointer-events-none absolute z-20 h-0.5 origin-left ${insets[indent]} ${edge === 'before' ? 'top-0' : 'bottom-0'}`}
    >
      <span className="block h-0.5 w-full rounded-full bg-[var(--primary-text)]" />
      <span className="absolute left-0 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-[var(--primary-text)] shadow-sm" />
    </motion.div>
  );
}
