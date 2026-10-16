import { cn } from '@/src/lib/utils';
import Image from 'next/image';

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span
      className={cn(
        'brand inline-flex items-center gap-[11px] text-[29px] font-[680] tracking-[-1px] text-foreground',
        small && 'brand-small gap-2 text-[15px] font-[650] tracking-[-0.3px]',
      )}
    >
      <Image
        src="/favicon.svg?v=3"
        alt=""
        width={small ? 20 : 31}
        height={small ? 20 : 31}
        unoptimized
        className={cn('brand-mark shrink-0', small ? 'size-5' : 'size-[31px]')}
      />
      <span>
        MyActivity<span className="brand-period text-primary-text">.</span>
      </span>
    </span>
  );
}
