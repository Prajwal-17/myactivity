export type TaskComposerEntry = {
  height: number;
  titleLeft: number;
  titleTop: number;
};

export function openInlineComposer(
  form: HTMLFormElement,
  title: HTMLTextAreaElement,
  entry: TaskComposerEntry,
) {
  const heading = title.parentElement;
  if (!heading || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return;

  const bounds = form.getBoundingClientRect();
  const titleBounds = title.getBoundingClientRect();
  const x = entry.titleLeft - (titleBounds.left - bounds.left);
  const y = entry.titleTop - (titleBounds.top - bounds.top);
  const tokens = getComputedStyle(form);
  const milliseconds = (name: string) => {
    const value = tokens.getPropertyValue(name).trim();
    return Number.parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
  };
  const timing = {
    duration: milliseconds('--motion-duration-composer-expand'),
    easing: tokens.getPropertyValue('--motion-ease-out').trim(),
  };
  const revealTiming: KeyframeAnimationOptions = {
    ...timing,
    delay: 24,
    duration: milliseconds('--motion-duration-composer-reveal'),
    fill: 'backwards',
  };
  form.setAttribute('data-composer-expanding', '');

  // Expand the slot in flow so the next row moves with the composer.
  const expansion = form.animate(
    [{ height: `${entry.height}px` }, { height: `${bounds.height}px` }],
    timing,
  );
  const titleMotion = heading.animate(
    [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }],
    timing,
  );
  const reveals = Array.from(
    form.querySelectorAll('[data-composer-reveal]'),
    (detail) =>
      detail.animate(
        [
          { opacity: 0, transform: 'translateY(-3px)' },
          { opacity: 1, transform: 'none' },
        ],
        revealTiming,
      ),
  );

  expansion.onfinish = () => {
    form.removeAttribute('data-composer-expanding');
  };
  return () => {
    expansion.onfinish = null;
    expansion.cancel();
    titleMotion.cancel();
    reveals.forEach((reveal) => reveal.cancel());
    form.removeAttribute('data-composer-expanding');
  };
}

export async function collapseComposer(
  form: HTMLFormElement,
  rowHeight?: number,
) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const height = form.getBoundingClientRect().height;
  const target = rowHeight ?? form.querySelector('textarea')?.offsetHeight ?? 0;
  form.style.overflow = 'clip';
  const closing = form.animate(
    [
      { height: height + 'px', opacity: 1 },
      { height: target + 'px', opacity: 0 },
    ],
    { duration: 190, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  );
  await closing.finished.catch(() => {});
}
