import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

type Tone = 'light' | 'paper' | 'dark' | 'photo';

/**
 * Franja a sangre (de borde a borde) con cabecera editorial centrada:
 * antetítulo espaciado, título con acento en cursiva y marca de agua opcional.
 * `fade` funde el final de la franja con el color de la siguiente.
 */
export function Band({ tone = 'light', fade, eyebrow, title, accent, watermark, action, photo, align = 'center', id, className = '', children }: {
  tone?: Tone;
  fade?: 'light' | 'dark';
  eyebrow?: string;
  title?: string;
  accent?: string;
  watermark?: string;
  action?: { href: string; label: string };
  photo?: string;
  align?: 'center' | 'left';
  id?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const classes = ['band', `band-${tone}`, fade ? `fade-${fade}` : '', `band-${align}`, className].filter(Boolean).join(' ');
  return <section id={id} className={classes} style={photo ? { '--band-photo': `url("${photo}")` } as React.CSSProperties : undefined}>
    {watermark && <span className="band-watermark" aria-hidden>{watermark}</span>}
    <div className="band-inner">
      {(eyebrow || title) && <header className="band-head" data-reveal>
        {eyebrow && <p className="band-eyebrow">{eyebrow}</p>}
        {title && <h2 className="band-title">{title}{accent && <> <em>{accent}</em></>}</h2>}
        {action && <ArrowLink href={action.href}>{action.label}</ArrowLink>}
      </header>}
      {children}
    </div>
  </section>;
}

/** Botón rectangular con la flecha en su propia caja, al estilo editorial. */
export function ArrowLink({ href, children, variant = 'outline' }: { href: string; children: React.ReactNode; variant?: 'outline' | 'solid' | 'light' }) {
  return <Link href={href} className={`arrow-link arrow-${variant}`}><span>{children}</span><span className="arrow-box" aria-hidden><ArrowRight size={16} /></span></Link>;
}

/** Texto gigante en movimiento continuo (dos filas en sentidos opuestos). Decorativo. */
export function Marquee({ rows }: { rows: string[][] }) {
  return <div className="marquee" aria-hidden>
    {rows.map((words, index) => {
      const line = words.map(word => <span key={word} className="marquee-item">{word}<i className="marquee-dot" /></span>);
      return <div key={index} className={index % 2 ? 'marquee-row reverse' : 'marquee-row'}>
        <div className="marquee-track"><div>{line}</div><div>{line}</div></div>
      </div>;
    })}
  </div>;
}
