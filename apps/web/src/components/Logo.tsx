/* oxlint-disable next/no-img-element -- The favicon is a self-hosted static asset with fixed dimensions. */
import { cn } from '@/src/lib/utils';

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span
      className={cn(
        'brand inline-flex items-center gap-[11px] text-[29px] font-[680] tracking-[-1px] text-foreground',
        small && 'brand-small gap-2 text-[15px] font-[650] tracking-[-0.3px]',
      )}
    >
      {/* The favicon is a self-hosted static asset with fixed dimensions. */}
      <img
        src="/favicon.svg?v=3"
        alt=""
        width={small ? 20 : 31}
        height={small ? 20 : 31}
        className={cn('brand-mark shrink-0', small ? 'size-5' : 'size-[31px]')}
      />
      <span>
        MyActivity<span className="brand-period text-primary-text">.</span>
      </span>
    </span>
  );
}
