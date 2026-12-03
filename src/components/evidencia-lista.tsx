"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { cx } from "./ui";
import { VisorImagenes } from "./visor-imagenes";

export interface EnlaceEvidencia {
  href: string | null;
  texto: string;
  titulo: string;
  /** Foto: se ve encima de la página */
  imagen: boolean;
}

/** Enlaces de evidencia: las fotos se abren en el visor; PDF, Excel y enlaces, en otra pestaña. */
export function ListaEvidencias({ enlaces, className }: { enlaces: EnlaceEvidencia[]; className?: string }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const fotos = enlaces.filter((x) => x.imagen && x.href);
  const clase = "inline-flex items-center gap-1 font-semibold text-brand hover:underline";
  return (
    <>
      <ul className={cx("space-y-0.5", className)}>
        {enlaces.map((x, i) => (
          <li key={i}>
            {x.href && /^https?:\/\//i.test(x.href) ? (
              x.imagen ? (
                <button type="button" title={x.titulo} className={clase} onClick={() => setAbierta(fotos.indexOf(x))}>
                  {x.texto}
                </button>
              ) : (
                <a href={x.href} target="_blank" rel="noreferrer" title={x.titulo} className={clase}>
                  {x.texto}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )
            ) : (
              <span className="font-semibold text-ink" title={x.href ? undefined : "No se pudo abrir el archivo"}>
                {x.texto}
              </span>
            )}
          </li>
        ))}
      </ul>
      {abierta !== null && <VisorImagenes imagenes={fotos.map((x) => ({ src: x.href!, nombre: x.titulo }))} inicio={abierta} onCerrar={() => setAbierta(null)} />}
    </>
  );
}
