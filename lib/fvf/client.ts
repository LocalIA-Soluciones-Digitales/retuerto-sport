import { decodeLatin } from './text';

export const FVF_BASE = 'https://www.fvf-bff.eus/pnfg/NPcd/';
/** Tamaño máximo de una página de la federación (las más grandes rondan los 150 KB). */
const MAX_BYTES = 5 * 1024 * 1024;

export class FvfThrottledError extends Error {
  constructor() {
    super('La federación ha dejado de responder (posible límite de peticiones). Se guarda lo sincronizado y se reintentará en la próxima ejecución.');
  }
}
export class FvfBudgetError extends Error {
  constructor(limit: number) { super(`Se ha alcanzado el máximo de ${limit} peticiones por ejecución.`); }
}

export interface FvfClientOptions {
  delayMs: number;
  maxRequests: number;
  userAgent: string;
  log?: (message: string) => void;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Cliente prudente para la web pública de la federación.
 *
 * La plataforma deja de responder (devuelve 200 con cuerpo vacío) cuando recibe
 * muchas peticiones seguidas, así que el cliente espera entre peticiones, limita el
 * total por ejecución y se detiene en cuanto detecta varias respuestas vacías seguidas.
 */
export class FvfClient {
  private cookies = new Map<string, string>();
  private last = 0;
  private consecutiveEmpty = 0;
  private reserve = 0;
  requests = 0;

  constructor(private options: FvfClientOptions) {}

  /**
   * Reserva peticiones del cupo para una fase posterior: mientras esté puesta, las
   * fases en curso se detienen antes (en maxRequests − reserva), de modo que la fase
   * reservada (los resultados de liga) siempre dispone de cupo. Ponla a 0 al llegar a ella.
   */
  setReserve(n: number) { this.reserve = Math.max(0, Math.min(this.options.maxRequests, Math.floor(n))); }

  private storeCookies(response: Response) {
    const headers = response.headers as Headers & { getSetCookie?: () => string[] };
    for (const cookie of headers.getSetCookie?.() ?? []) {
      const [pair] = cookie.split(';');
      const [name, ...value] = pair.split('=');
      if (name) this.cookies.set(name.trim(), value.join('=').trim());
    }
  }

  private async raw(path: string): Promise<string> {
    if (this.requests >= this.options.maxRequests - this.reserve) throw new FvfBudgetError(this.options.maxRequests);
    const wait = this.last + this.options.delayMs + Math.random() * 1000 - Date.now();
    if (wait > 0) await sleep(wait);
    this.requests += 1;
    this.last = Date.now();

    let url = path.startsWith('http') ? path : FVF_BASE + path;
    // La plataforma redirige para fijar la cookie de sesión: se siguen las redirecciones a mano.
    for (let hop = 0; hop < 5; hop++) {
      const response = await fetch(url, {
        redirect: 'manual',
        headers: {
          'User-Agent': this.options.userAgent,
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'es-ES,es;q=0.9',
          ...(this.cookies.size ? { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
        },
        signal: AbortSignal.timeout(45_000),
      });
      this.storeCookies(response);
      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        const next = new URL(location, url);
        // Solo se siguen redirecciones dentro de la federación (las cookies no salen de ahí).
        if (next.protocol !== 'https:' || !/(^|\.)fvf-bff\.eus$/.test(next.hostname)) throw new Error(`Redirección inesperada fuera de la federación: ${next.origin}`);
        url = next.toString();
        continue;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status} en ${url}`);
      const bytes = await response.arrayBuffer();
      // Las páginas reales pesan como mucho unos cientos de KB: una respuesta enorme no se analiza
      // (protege al lector HTML de documentos anómalos o manipulados).
      if (bytes.byteLength > MAX_BYTES) throw new Error(`Respuesta demasiado grande (${bytes.byteLength} bytes) en ${url}`);
      return decodeLatin(bytes);
    }
    throw new Error(`Demasiadas redirecciones en ${path}`);
  }

  /**
   * Descarga una página. Algunas consultas devuelven legítimamente un cuerpo vacío
   * (p. ej. un grupo que no corresponde al equipo), pero tres vacíos seguidos se
   * interpretan como bloqueo temporal y detienen la sincronización.
   */
  async get(path: string, { expectContent = true } = {}): Promise<string> {
    let body = await this.raw(path);
    if (!body.trim() && expectContent) {
      this.options.log?.(`  · respuesta vacía, se reintenta en 60 s: ${path.slice(0, 90)}`);
      await sleep(60_000);
      body = await this.raw(path);
    }
    const empty = body.trim() === '' || (/No se ha aceptado el cookie/.test(body) && body.length < 300);
    // Una consulta exploratoria vacía (expectContent: false) es una respuesta válida, no un bloqueo.
    if (empty && !expectContent) return '';
    if (empty) {
      this.consecutiveEmpty += 1;
      if (this.consecutiveEmpty >= 3) throw new FvfThrottledError();
      return '';
    }
    this.consecutiveEmpty = 0;
    return body;
  }
}
