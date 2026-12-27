import styles from './intro.module.css';

const STRIPES = 8;

/* Se ve una vez por sesión: si ya se vio, o el sistema pide menos movimiento, se marca para no mostrarla.
   Va en línea y justo detrás de la capa para que decida antes de pintar la página. */
const DECIDE = `(function(){var e=document.getElementById('intro');if(!e)return;try{if(sessionStorage.getItem('rs-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches){e.setAttribute('data-skip','')}else{sessionStorage.setItem('rs-intro','1')}}catch(_){e.setAttribute('data-skip','')}})()`;

/** Entrada a la web: el escudo aparece sobre las rayas rojas de la camiseta y las rayas se abren hacia arriba y hacia abajo. */
export function Intro({ crest }: { crest?: string | null }) {
  return <>
    <div id="intro" className={styles.intro} aria-hidden suppressHydrationWarning>
      {Array.from({ length: STRIPES }, (_, i) => <span key={i} className={styles.stripe} style={{ '--i': i } as React.CSSProperties} />)}
      <div className={styles.center}>
        <div className={styles.badge}>
          <svg viewBox="0 0 100 100" className={styles.ring}><circle cx="50" cy="50" r="47" /></svg>
          {/* eslint-disable-next-line @next/next/no-img-element -- escudo ya optimizado, tiene que estar al primer pintado */}
          {crest && <img src={crest} alt="" className={styles.crest} />}
        </div>
        <p className={styles.name}>SD Retuerto <em>Sport</em></p>
        <p className={styles.since}><i />Barakaldo · Desde 1923<i /></p>
      </div>
    </div>
    <script dangerouslySetInnerHTML={{ __html: DECIDE }} />
  </>;
}
