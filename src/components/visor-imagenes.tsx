"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { verEvidencias } from "@/app/(app)/registrar/actions";
import { esArchivoEvidencia, esImagenEvidencia, nombreEvidencia } from "@/lib/evidencia";

export interface ImagenVisor {
  src: string;
  nombre: string;
}

/** Muestra fotos encima de la página (sin abrir otra pestaña), con anterior/siguiente. */
export function VisorImagenes({ imagenes, inicio, onCerrar }: { imagenes: ImagenVisor[]; inicio: number; onCerrar: () => void }) {
  const [i, setI] = useState(inicio);
  const n = imagenes.length;
  const mover = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
      if (e.key === "ArrowLeft" && n > 1) mover(-1);
      if (e.key === "ArrowRight" && n > 1) mover(1);
    };
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = antes;
      document.removeEventListener("keydown", tecla);
    };
  }, [onCerrar, mover, n]);

  const img = imagenes[i];
  if (!img) return null;
  const flecha = "absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20";

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={img.nombre} className="fixed inset-0 z-[100] flex flex-col bg-black/95" onClick={onCerrar}>
      <div className="flex items-center gap-3 px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
        <span className="text-[13px] tabular text-white/70">{n > 1 ? `${i + 1} / ${n}` : ""}</span>
        <span className="min-w-0 flex-1 truncate text-center text-[14px] font-medium">{img.nombre}</span>
        <a href={img.src} target="_blank" rel="noreferrer" title="Abrir en otra pestaña" aria-label="Abrir en otra pestaña" className="grid h-10 w-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
          <ExternalLink className="h-4 w-4" />
        </a>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" autoFocus className="grid h-10 w-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-6 sm:px-16">
        {/* eslint-disable-next-line @next/next/no-img-element -- enlace firmado y temporal del almacenamiento */}
        <img src={img.src} alt={img.nombre} className="max-h-full max-w-full rounded-md object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
        {n > 1 && (
          <>
            <button type="button" aria-label="Anterior" className={`${flecha} left-2 sm:left-4`} onClick={(e) => (e.stopPropagation(), mover(-1))}>
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button type="button" aria-label="Siguiente" className={`${flecha} right-2 sm:right-4`} onClick={(e) => (e.stopPropagation(), mover(1))}>
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Para formularios: abre las fotos ya subidas (pide enlaces temporales al servidor). */
export function useVisorEvidencias() {
  const [abierto, setAbierto] = useState<{ imagenes: ImagenVisor[]; inicio: number } | null>(null);
  const [cargando, setCargando] = useState(false);
  const abrir = async (lista: string[], ruta: string) => {
    const fotos = lista.filter((x) => esArchivoEvidencia(x) && esImagenEvidencia(x));
    if (cargando || !fotos.includes(ruta)) return;
    setCargando(true);
    try {
      const enlaces = await verEvidencias(fotos);
      const imagenes = fotos.flatMap((x) => (enlaces[x] ? [{ src: enlaces[x], nombre: nombreEvidencia(x) }] : []));
      const inicio = imagenes.findIndex((x) => x.nombre === nombreEvidencia(ruta));
      if (imagenes.length) setAbierto({ imagenes, inicio: Math.max(0, inicio) });
    } finally {
      setCargando(false);
    }
  };
  const visor = abierto && <VisorImagenes imagenes={abierto.imagenes} inicio={abierto.inicio} onCerrar={() => setAbierto(null)} />;
  return { abrir, visor, cargando };
}
