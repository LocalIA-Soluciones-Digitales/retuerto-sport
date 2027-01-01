import { normalizar } from './asistente';

/**
 * Deja una pregunta lista para guardar: sin emails, teléfonos, documentos ni el nombre de quien se presenta.
 * Devuelve null si no queda nada útil («???», «asdf»).
 */
export function anonimizar(pregunta: string): { clave: string; pregunta: string } | null {
  const limpia = pregunta
    .replace(/\S+@\S+/g, '(email)')
    .replace(/\b(?:[xyz]\s?-?)?\d{7,8}\s?-?[a-z]\b/gi, '(documento)')
    .replace(/\+?\d(?:[\s.-]?\d){5,}/g, '(número)')
    .replace(/\b(me llamo|se llama|mi nombre es|soy)\s+\p{Lu}\p{L}+(?:\s+\p{Lu}\p{L}+)*/gu, '$1 (nombre)')
    .replace(/\b(me llamo|se llama|mi nombre es)\s+(?!\(nombre\))\p{L}+(?:\s+\p{L}+)?/giu, '$1 (nombre)')
    .replace(/\s+/g, ' ').trim().slice(0, 200);
  const clave = normalizar(limpia).slice(0, 200);
  return clave.length >= 8 && clave.includes(' ') ? { clave, pregunta: limpia } : clave.length >= 4 && /[aeiou]/.test(clave) ? { clave, pregunta: limpia } : null;
}
