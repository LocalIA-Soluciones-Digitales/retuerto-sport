'use client';

import { useEffect, useRef } from 'react';
import { LoaderCircle } from 'lucide-react';
import { abrirEnlace } from '@/lib/gestion/acciones';
import ui from './ui.module.css';

/** Abre la sesión con los tokens del enlace y lleva a poner la contraseña. */
export function AbrirEnlace() {
  const hecho = useRef(false);
  useEffect(() => {
    if (hecho.current) return;
    hecho.current = true;
    const datos = new URLSearchParams(window.location.hash.slice(1));
    // Los tokens no se quedan en la barra de direcciones ni en el historial.
    window.history.replaceState(null, '', window.location.pathname);
    abrirEnlace(datos.get('access_token') ?? '', datos.get('refresh_token') ?? '')
      .catch(() => ({ ok: false }))
      .then(r => window.location.replace(r.ok ? '/acceso/contrasena' : '/acceso?error=enlace'));
  }, []);
  return <p className={ui.notice} role="status"><LoaderCircle size={18} aria-hidden />Entrando…</p>;
}
