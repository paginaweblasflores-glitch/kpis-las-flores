"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cx } from "./ui";

export interface OpcionDesplegable {
  value: string;
  label: string;
  /** Opciones con el mismo grupo se muestran bajo un título */
  grupo?: string;
  /** Se ve en la lista pero no se puede elegir (p. ej. «ya registrado») */
  deshabilitada?: boolean;
  /** Texto corto a la derecha de la opción */
  nota?: string;
}

type Variante = "campo" | "campoSm" | "plano";

const TRIGGER: Record<Variante, string> = {
  // Igual que los campos del sistema: borde marcado, sombra interior y foco eucalipto
  campo:
    "h-11 w-full rounded-xl border-[1.5px] border-field-line bg-field pl-3.5 pr-10 text-[14px] text-ink shadow-[inset_0_1px_2px_rgb(24_33_30/0.06)] hover:border-[#93a39a]",
  campoSm:
    "h-9 w-full rounded-lg border-[1.5px] border-field-line bg-field pl-3 pr-8 text-[13.5px] text-ink shadow-[inset_0_1px_2px_rgb(24_33_30/0.06)] hover:border-[#93a39a]",
  // Sin borde, para controles compactos (mes y año del selector de periodo)
  plano: "h-9 rounded-lg pl-2.5 pr-8 text-[13.5px] font-semibold text-ink hover:bg-canvas",
};

/**
 * Desplegable propio del sistema (reemplaza al <select> nativo).
 * - Lista con esquinas redondeadas, sombra y ✓ en la opción elegida.
 * - Teclado: flechas, Inicio/Fin, Enter, Esc y búsqueda por letra.
 * - Se abre hacia abajo o hacia arriba según el espacio, sobre cualquier contenedor (portal).
 * - Con `name`, envía el valor en formularios mediante un campo oculto.
 */
export function Desplegable({
  value,
  onChange,
  opciones,
  placeholder = "Selecciona…",
  ariaLabel,
  id,
  name,
  disabled,
  variante = "campo",
  className,
  anchoMin = 200,
}: {
  value: string;
  onChange: (v: string) => void;
  opciones: OpcionDesplegable[];
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  variante?: Variante;
  className?: string;
  anchoMin?: number;
}) {
  const uid = useId();
  const listaId = `${uid}-lista`;
  const botonRef = useRef<HTMLButtonElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number; maxH: number } | null>(null);
  const busqueda = useRef({ texto: "", t: 0 });

  const actual = opciones.find((o) => o.value === value);
  const indiceActual = opciones.findIndex((o) => o.value === value);

  const ubicar = useCallback(() => {
    const r = botonRef.current?.getBoundingClientRect();
    if (!r) return;
    const vh = window.innerHeight;
    const width = Math.max(r.width, anchoMin);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const abajo = vh - r.bottom - 8;
    const arriba = r.top - 8;
    const alto = Math.min(320, opciones.length * 40 + 12);
    if (abajo >= Math.min(alto, 220) || abajo >= arriba) {
      setPos({ left, top: r.bottom + 6, width, maxH: Math.max(140, Math.min(320, abajo - 6)) });
    } else {
      setPos({ left, bottom: vh - r.top + 6, width, maxH: Math.max(140, Math.min(320, arriba - 6)) });
    }
  }, [anchoMin, opciones.length]);

  const abrir = () => {
    if (disabled) return;
    ubicar();
    setActivo(indiceActual >= 0 ? indiceActual : 0);
    setAbierto(true);
  };
  const cerrar = useCallback((enfocar = true) => {
    setAbierto(false);
    if (enfocar) botonRef.current?.focus();
  }, []);
  const elegir = (i: number) => {
    const o = opciones[i];
    if (!o || o.deshabilitada) return;
    if (o.value !== value) onChange(o.value);
    cerrar();
  };

  // Mantener la lista pegada al botón al desplazar o cambiar el tamaño de la ventana
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!listaRef.current?.contains(t) && !botonRef.current?.contains(t)) cerrar(false);
    };
    window.addEventListener("resize", ubicar);
    window.addEventListener("scroll", ubicar, true);
    document.addEventListener("mousedown", fuera);
    return () => {
      window.removeEventListener("resize", ubicar);
      window.removeEventListener("scroll", ubicar, true);
      document.removeEventListener("mousedown", fuera);
    };
  }, [abierto, ubicar, cerrar]);

  // La opción activa siempre visible dentro de la lista
  useLayoutEffect(() => {
    if (!abierto || activo < 0) return;
    listaRef.current?.querySelector<HTMLElement>(`[data-i="${activo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [abierto, activo]);

  const teclear = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const n = opciones.length;
    if (!abierto) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        abrir();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActivo((a) => Math.min(n - 1, a + 1));
        return;
      case "ArrowUp":
        e.preventDefault();
        setActivo((a) => Math.max(0, a - 1));
        return;
      case "Home":
        e.preventDefault();
        setActivo(0);
        return;
      case "End":
        e.preventDefault();
        setActivo(n - 1);
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        elegir(activo);
        return;
      case "Escape":
      case "Tab":
        cerrar(e.key === "Escape");
        return;
    }
    // Búsqueda por letras: salta a la primera opción que empieza con lo escrito
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const ahora = Date.now();
      busqueda.current.texto = (ahora - busqueda.current.t < 700 ? busqueda.current.texto : "") + e.key.toLowerCase();
      busqueda.current.t = ahora;
      const quitar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      const i = opciones.findIndex((o) => quitar(o.label).startsWith(quitar(busqueda.current.texto)));
      if (i >= 0) setActivo(i);
    }
  };

  const grupos = useMemo(() => {
    const hayGrupos = opciones.some((o) => o.grupo);
    if (!hayGrupos) return null;
    const out: { grupo: string; items: { o: OpcionDesplegable; i: number }[] }[] = [];
    opciones.forEach((o, i) => {
      const g = o.grupo ?? "";
      const ultimo = out[out.length - 1];
      if (ultimo && ultimo.grupo === g) ultimo.items.push({ o, i });
      else out.push({ grupo: g, items: [{ o, i }] });
    });
    return out;
  }, [opciones]);

  const fila = ({ o, i }: { o: OpcionDesplegable; i: number }) => {
    const elegida = o.value === value;
    return (
      <li
        key={`${o.value}-${i}`}
        id={`${uid}-op-${i}`}
        data-i={i}
        role="option"
        aria-selected={elegida}
        aria-disabled={o.deshabilitada || undefined}
        onMouseEnter={() => setActivo(i)}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => elegir(i)}
        className={cx(
          "flex items-center gap-2 rounded-lg px-3 py-2 text-[14px] transition-colors",
          o.deshabilitada ? "cursor-not-allowed text-muted/70" : cx("cursor-pointer", i === activo ? "bg-brand-50 text-ink" : "text-ink-2"),
          elegida && "font-semibold text-ink",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{o.label}</span>
        {o.nota && <span className="shrink-0 text-[12px] text-muted">{o.nota}</span>}
        {elegida && <Check className="h-4 w-4 shrink-0 text-brand" />}
      </li>
    );
  };

  return (
    <>
      <button
        ref={botonRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={abierto ? listaId : undefined}
        aria-activedescendant={abierto && activo >= 0 ? `${uid}-op-${activo}` : undefined}
        disabled={disabled}
        onClick={() => (abierto ? cerrar() : abrir())}
        onKeyDown={teclear}
        className={cx(
          "relative inline-flex min-w-0 cursor-pointer items-center text-left outline-none transition-[border-color,box-shadow,background-color]",
          "focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/15",
          abierto && variante !== "plano" && "border-brand ring-4 ring-brand/15",
          abierto && variante === "plano" && "bg-canvas",
          "disabled:cursor-not-allowed disabled:border-line disabled:bg-tint disabled:text-ink-2 disabled:shadow-none",
          TRIGGER[variante],
          className,
        )}
      >
        <span className={cx("min-w-0 flex-1 truncate", !actual && "text-muted")}>{actual?.label ?? placeholder}</span>
        <ChevronDown
          className={cx(
            "pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-muted transition-transform",
            variante === "campo" ? "right-3.5" : "right-2.5",
            abierto && "rotate-180",
          )}
        />
      </button>
      {name && <input type="hidden" name={name} value={value} />}

      {abierto &&
        pos &&
        createPortal(
          <ul
            ref={listaRef}
            id={listaId}
            role="listbox"
            aria-label={ariaLabel}
            tabIndex={-1}
            style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxH }}
            className="fixed z-[70] overflow-y-auto rounded-xl border border-line bg-card p-1.5 shadow-pop"
          >
            {grupos
              ? grupos.map((g) => (
                  <li key={g.grupo || "_"} role="presentation">
                    {g.grupo && <p className="px-3 pb-1 pt-2 text-[12px] font-semibold text-muted">{g.grupo}</p>}
                    <ul role="group" aria-label={g.grupo || undefined}>
                      {g.items.map(fila)}
                    </ul>
                  </li>
                ))
              : opciones.map((o, i) => fila({ o, i }))}
          </ul>,
          document.body,
        )}
    </>
  );
}
