"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { iniciarCarga } from "./barra-carga";
import { Bell, BellOff, ChevronRight, X } from "lucide-react";
import { abrirAviso, marcarAvisosVistos, type Avisos, type AvisoItem } from "@/app/(app)/avisos/actions";

const EVENTO_ABRIR = "kpis:abrir-avisos";
const REFRESCO_MS = 3 * 60 * 1000;
/** Al volver a la pestaña se actualiza solo si pasó al menos este tiempo */
const MINIMO_MS = 60 * 1000;

/** Botón que abre el modal de avisos desde cualquier parte (por ejemplo, el Panel). */
export function BotonVerAvisos({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR))} className={className}>
      {children}
    </button>
  );
}

/**
 * Campana de avisos del menú lateral.
 * - El punto rojo aparece solo cuando hay avisos nuevos (no vistos).
 * - Al abrir la campana, los avisos pasan a vistos y el punto se apaga.
 * - Al hacer clic en un aviso, se lleva al módulo que corresponde y el aviso desaparece.
 * Los avisos se piden después de mostrar la página y cada 3 minutos: no frenan la navegación.
 */
export function AvisosCampana({ claseItem = "", enBarra = false }: { claseItem?: string; enBarra?: boolean }) {
  const router = useRouter();
  const [datos, setDatos] = useState<Avisos | null>(null);
  const [abierto, setAbierto] = useState(false);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; bottom?: number; top?: number; width: number }>({ left: 16, bottom: 16, width: 400 });
  const datosRef = useRef<Avisos | null>(null);
  useEffect(() => {
    datosRef.current = datos;
  }, [datos]);

  useEffect(() => {
    let vivo = true;
    let ultima = 0;
    const cargar = () => {
      ultima = Date.now();
      fetch("/avisos/datos")
        .then((r) => (r.ok && !r.redirected ? (r.json() as Promise<Avisos>) : Promise.reject(new Error("sin avisos"))))
        .then((d) => vivo && setDatos(d))
        .catch(() => {
          /* si falla la consulta no se muestran avisos: no bloquea el sistema */
        });
    };
    cargar();
    const t = setInterval(cargar, REFRESCO_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible" && Date.now() - ultima > MINIMO_MS) cargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  const abrir = useCallback(() => {
    const r = botonRef.current?.getBoundingClientRect();
    const vw = window.innerWidth;
    const width = Math.min(400, vw - 16);
    // Junto a la campana (a la derecha del menú); en pantallas angostas, sin salirse del borde
    if (enBarra) {
      // Barra superior: debajo de la campana, alineado a su borde derecho
      const left = r ? Math.max(8, Math.min(r.right - width, vw - width - 8)) : 16;
      setPos({ left, top: r ? r.bottom + 8 : 64, width });
    } else {
      const left = r ? Math.max(8, Math.min(r.right + 8, vw - width - 8)) : 16;
      const bottom = r ? Math.max(8, window.innerHeight - r.bottom) : 16;
      setPos({ left, bottom, width });
    }
    setAbierto(true);
    const d = datosRef.current;
    if (!d || d.nuevos === 0) return;
    void marcarAvisosVistos(d.items.filter((i) => i.nuevo).map((i) => i.clave));
    // Se apaga el punto rojo; las etiquetas «Nuevo» siguen visibles mientras el modal está abierto
    setDatos({ ...d, nuevos: 0 });
  }, [enBarra]);

  const cerrar = useCallback(() => {
    setAbierto(false);
    setDatos((d) => (d ? { ...d, items: d.items.map((i) => ({ ...i, nuevo: false })) } : d));
  }, []);

  useEffect(() => {
    const alAbrir = () => abrir();
    window.addEventListener(EVENTO_ABRIR, alAbrir);
    return () => window.removeEventListener(EVENTO_ABRIR, alAbrir);
  }, [abrir]);

  useEffect(() => {
    if (!abierto) return;
    cerrarRef.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !botonRef.current?.contains(t)) cerrar();
    };
    document.addEventListener("keydown", esc);
    document.addEventListener("mousedown", fuera);
    return () => {
      document.removeEventListener("keydown", esc);
      document.removeEventListener("mousedown", fuera);
    };
  }, [abierto, cerrar]);

  const ir = (a: AvisoItem) => {
    void abrirAviso(a.clave);
    setDatos((d) => (d ? { ...d, items: d.items.filter((i) => i.clave !== a.clave) } : d));
    setAbierto(false);
    iniciarCarga();
    router.push(a.href);
  };

  const hayNuevos = (datos?.nuevos ?? 0) > 0;

  return (
    <>
      {enBarra ? (
        <button ref={botonRef} type="button" onClick={() => (abierto ? cerrar() : abrir())} title="Avisos" className="relative grid size-9 place-items-center rounded-md text-muted transition-colors hover:bg-card-2 hover:text-ink" aria-expanded={abierto} aria-haspopup="dialog" aria-label={hayNuevos ? `Avisos: ${datos!.nuevos} nuevos` : "Avisos"}>
          <Bell className="size-[18px]" />
          {hayNuevos && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-bad ring-2 ring-card" />}
        </button>
      ) : (
        <button ref={botonRef} type="button" onClick={() => (abierto ? cerrar() : abrir())} className={`${claseItem} w-full`} aria-expanded={abierto} aria-haspopup="dialog" aria-label={hayNuevos ? `Avisos: ${datos!.nuevos} nuevos` : "Avisos"}>
          <span className="relative">
            <Bell className="h-[18px] w-[18px]" />
            {hayNuevos && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-bad ring-2 ring-side" />}
          </span>
          <span className="flex-1 text-left">Avisos</span>
        </button>
      )}

      {/* Panel junto a la campana. Portal al <body>: el menú lateral usa transform y lo encerraría */}
      {abierto &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-labelledby="titulo-avisos"
            style={{ left: pos.left, bottom: pos.bottom, top: pos.top, width: pos.width }}
            className="fixed z-[60] flex max-h-[min(560px,calc(100vh-24px))] flex-col overflow-hidden rounded-2xl border border-line bg-card text-ink shadow-pop"
          >
            <div className="flex items-center gap-3 border-b border-line-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <h2 id="titulo-avisos" className="text-[15px] font-semibold">
                  Avisos
                </h2>
                {datos && <p className="text-[13px] text-muted">{datos.periodo}</p>}
              </div>
              <button ref={cerrarRef} type="button" onClick={cerrar} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-line-2 hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>

            {!datos ? (
              <p className="px-5 py-8 text-center text-[13.5px] text-muted">Cargando…</p>
            ) : datos.items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-10 text-muted">
                <BellOff className="h-6 w-6" />
                <p className="text-[14px] font-medium">Sin avisos</p>
              </div>
            ) : (
              <ul className="divide-y divide-line-2 overflow-y-auto">
                {datos.items.map((a) => (
                  <li key={a.clave}>
                    <button type="button" onClick={() => ir(a)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition hover:bg-tint">
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${a.severidad === "alta" ? "bg-bad" : "bg-warn"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold">{a.titulo}</span>
                          {a.nuevo && <span className="rounded-full bg-bad-50 px-1.5 py-px text-[11px] font-semibold text-bad">Nuevo</span>}
                        </span>
                        {a.detalle && <span className="block text-[13px] text-ink-2">{a.detalle}</span>}
                        <span className="block text-[12px] text-muted">
                          {a.tipo} · {a.empresa}
                        </span>
                      </span>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-faint" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
