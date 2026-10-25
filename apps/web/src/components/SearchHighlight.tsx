import { Fragment } from 'react';
import { highlightWritingText } from '@myactivity/shared/domain/writing-search';

const highlightClass = 'rounded-sm bg-primary-soft text-primary-text';
export function SearchHighlight({
  text,
  words,
}: {
  text: string;
  words: readonly string[];
}) {
  return highlightWritingText(text, words).map((part, index) =>
    part.match ? (
      <mark key={index} className={highlightClass}>
        {part.text}
      </mark>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
}

type MarkdownNode = {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  tagName?: string;
  properties?: Record<string, unknown>;
};
export function rehypeSearchHighlights(words: readonly string[]) {
  return () => (tree: MarkdownNode) => {
    function visit(node: MarkdownNode) {
      if (!node.children) return;
      node.children = node.children.flatMap((child): MarkdownNode[] => {
        if (child.type !== 'text' || !child.value) {
          visit(child);
          return [child];
        }
        return highlightWritingText(child.value, words).map((part) =>
          part.match
            ? {
                type: 'element',
                tagName: 'mark',
                properties: { className: highlightClass.split(' ') },
                children: [{ type: 'text', value: part.text }],
              }
            : { type: 'text', value: part.text },
        );
      });
    }
    visit(tree);
  };
}
