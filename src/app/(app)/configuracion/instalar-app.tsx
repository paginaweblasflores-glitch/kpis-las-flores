"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Download } from "lucide-react";

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Ventana = Window & { __instalar?: EventoInstalar | null };

// El aviso de Chrome llega una sola vez al abrir el sistema; lo guarda el script de app/layout.tsx
const suscribir = (fn: () => void) => {
  const modo = window.matchMedia("(display-mode: standalone)");
  window.addEventListener("instalar-cambio", fn);
  modo.addEventListener("change", fn);
  return () => {
    window.removeEventListener("instalar-cambio", fn);
    modo.removeEventListener("change", fn);
  };
};
const estado = () => {
  if (window.matchMedia("(display-mode: standalone)").matches) return "dentro";
  return (window as Ventana).__instalar ? "listo" : "manual";
};

/** Instala el sistema como aplicativo. Si el navegador no ofrece el botón directo, explica cómo hacerlo. */
export function InstalarApp() {
  const modo = useSyncExternalStore(suscribir, estado, () => "manual");
  const [ayuda, setAyuda] = useState(false);
  const [hecho, setHecho] = useState(false);

  if (modo === "dentro" || hecho)
    return (
      <p className="inline-flex items-center gap-1.5 text-[12.5px] text-ok" role="status">
        <Check className="size-4" /> {hecho && modo !== "dentro" ? "Listo: búscalo entre las aplicaciones de tu equipo." : "Estás usando el aplicativo."}
      </p>
    );

  async function instalar() {
    const w = window as Ventana;
    const e = w.__instalar;
    if (!e) return setAyuda((a) => !a);
    w.__instalar = null; // el navegador solo permite usarlo una vez
    await e.prompt();
    if ((await e.userChoice).outcome === "accepted") setHecho(true);
    window.dispatchEvent(new Event("instalar-cambio"));
  }

  return (
    <div>
      <button type="button" onClick={instalar} aria-expanded={modo === "manual" ? ayuda : undefined} className="btn-ghost h-9">
        <Download className="size-4" /> Instalar aplicativo
      </button>
      {ayuda && modo === "manual" && (
        <ul className="mt-3 space-y-1.5 text-[12.5px] text-muted">
          <li>
            <b className="font-medium text-ink">Android:</b> en Chrome, toca el menú ⋮ y luego «Instalar app» o «Agregar a la pantalla principal».
          </li>
          <li>
            <b className="font-medium text-ink">iPhone:</b> en Safari, toca Compartir y luego «Agregar a inicio».
          </li>
          <li>
            <b className="font-medium text-ink">Computadora:</b> en Chrome o Edge, usa el ícono de instalar de la barra de direcciones.
          </li>
          <li>Si ya lo instalaste, ábrelo desde su ícono.</li>
        </ul>
      )}
    </div>
  );
}
