import Image from 'next/image';

export function ClubMark({ crest, size = 42, className = '' }: { crest: string | null; size?: number; className?: string }) {
  return <span className={`brand-mark ${crest ? 'brand-mark-official' : ''} ${className}`} style={{ width: size, height: size }} aria-hidden="true">
    <Image src={crest ?? '/icon-192.png'} width={size} height={size} unoptimized alt="" />
  </span>;
}
