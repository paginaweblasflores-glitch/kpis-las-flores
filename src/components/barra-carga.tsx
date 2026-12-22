"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const INICIO = "kpis:carga-inicio";
const FIN = "kpis:carga-fin";

/** Avisa que empieza una navegación hecha por código (router.push / router.refresh). */
export const iniciarCarga = () => void window.dispatchEvent(new Event(INICIO));
/** Avisa que terminó una carga que no cambia la URL (por ejemplo, router.refresh). */
export const terminarCarga = () => void window.dispatchEvent(new Event(FIN));

/**
 * Barra de carga delgada en la parte superior (como WhatsApp Web o GitHub).
 * La página actual sigue visible mientras carga la siguiente; la barra avanza
 * y se completa cuando cambia la ruta.
 */
export function BarraCarga() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const ruta = `${pathname}?${sp.toString()}`;
  const [progreso, setProgreso] = useState<number | null>(null);
  const goteo = useRef<ReturnType<typeof setInterval> | null>(null);
  const seguridad = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ocultar = useRef<ReturnType<typeof setTimeout> | null>(null);

  const limpiar = () => {
    if (goteo.current) clearInterval(goteo.current);
    if (seguridad.current) clearTimeout(seguridad.current);
    if (ocultar.current) clearTimeout(ocultar.current);
  };

  useEffect(() => {
    const iniciar = () => {
      limpiar();
      setProgreso(8);
      // Avanza rápido al inicio y cada vez más lento, sin llegar al 100 % hasta que termine
      goteo.current = setInterval(() => setProgreso((p) => (p === null ? p : p + (92 - p) * 0.12)), 200);
      seguridad.current = setTimeout(() => terminar(), 20000);
    };
    const terminar = () => {
      limpiar();
      setProgreso((p) => (p === null ? null : 100));
      ocultar.current = setTimeout(() => setProgreso(null), 280);
    };

    // Clics en enlaces internos que llevan a otra página
    const alClic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      iniciar();
    };

    window.addEventListener(INICIO, iniciar);
    window.addEventListener(FIN, terminar);
    window.addEventListener("popstate", iniciar);
    document.addEventListener("click", alClic, true);
    return () => {
      limpiar();
      window.removeEventListener(INICIO, iniciar);
      window.removeEventListener(FIN, terminar);
      window.removeEventListener("popstate", iniciar);
      document.removeEventListener("click", alClic, true);
    };
  }, []);

  // Cambió la ruta: la nueva página ya está en pantalla
  useEffect(() => {
    terminarCarga();
  }, [ruta]);

  if (progreso === null) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div
        className="h-full bg-brand shadow-[0_0_8px_rgb(44_89_103/0.5)] transition-[width,opacity] duration-200 ease-out"
        style={{ width: `${progreso}%`, opacity: progreso >= 100 ? 0 : 1 }}
      />
    </div>
  );
}
