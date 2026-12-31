import 'server-only';
import { createHash } from 'node:crypto';
import { after } from 'next/server';
import { sendNotification } from 'web-push';
import { rpcServicio } from '../gestion/rpc';
import { agrupar, endpointValido, type Aviso } from './tipos';

interface Dispositivo { id: string; endpoint: string; p256dh: string; auth: string; avisos: Aviso[] }

const SIMULTANEOS = 25;

export const clavePublica = () => process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? process.env.VAPID_PUBLIC_KEY : null;

/** Envía lo pendiente de la cola. Se puede llamar a la vez desde varios sitios: cada aviso se reserva una sola vez. */
export async function enviarAvisos(): Promise<{ enviados: number; fallidos: number; bajas: number }> {
  const total = { enviados: 0, fallidos: 0, bajas: 0 };
  const publicKey = clavePublica();
  if (!publicKey) return total;
  const vapidDetails = {
    subject: process.env.VAPID_SUBJECT || process.env.NEXT_PUBLIC_SITE_URL || 'https://retuerto-sport.vercel.app',
    publicKey, privateKey: process.env.VAPID_PRIVATE_KEY!,
  };

  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const { data, error } = await rpcServicio<{ ids: number[]; dispositivos: Dispositivo[] }>('retuerto_servicio_push_reclamar');
    if (error) { console.error('[avisos] cola', error.code, error.message); break; }
    if (!data?.ids.length) break;

    const bajas = new Set<string>();
    const envios = data.dispositivos.filter(d => endpointValido(d.endpoint)).flatMap(d => agrupar(d.avisos).map(aviso => ({ d, aviso })));
    const uno = async ({ d, aviso }: (typeof envios)[number]) => {
      const { titulo, cuerpo, url, etiqueta } = aviso;
      try {
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify({ titulo, cuerpo, url, etiqueta }), {
          vapidDetails, timeout: 10_000,
          TTL: Math.max(60, Math.round((Date.parse(aviso.caduca) - Date.now()) / 1000)),
          urgency: aviso.tipo === 'citas' || aviso.tipo === 'fisio_citas' ? 'high' : 'normal',
          // Con el móvil apagado, solo llega el último de cada etiqueta.
          topic: createHash('sha256').update(etiqueta).digest('base64url').slice(0, 32),
        });
        total.enviados++;
      } catch (e) {
        const estado = (e as { statusCode?: number }).statusCode;
        if (estado === 404 || estado === 410) { bajas.add(d.id); return; }
        total.fallidos++;
        // Sin la dirección del dispositivo: es un dato personal.
        console.error('[avisos] envío', estado ?? (e as Error).message);
      }
    };
    for (let i = 0; i < envios.length; i += SIMULTANEOS) await Promise.all(envios.slice(i, i + SIMULTANEOS).map(uno));
    total.bajas += bajas.size;
    const cierre = await rpcServicio('retuerto_servicio_push_cerrar', { p_ids: data.ids, p_bajas: [...bajas] });
    if (cierre.error) { console.error('[avisos] cierre', cierre.error.message); break; }
  }
  return total;
}

/** Tras responder a la persona, envía los avisos que haya generado lo que acaba de hacer. */
export function enviarDespues() {
  if (clavePublica()) after(() => enviarAvisos().catch(e => console.error('[avisos]', (e as Error).message)));
}
