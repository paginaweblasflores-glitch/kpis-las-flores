"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Desplegable } from "./desplegable";
import { iniciarCarga } from "./barra-carga";

/** Desplegable que escribe su valor en un parámetro de la URL. */
export function SelectorUrl({
  nombre,
  valor,
  opciones,
  etiqueta,
  ancho = "w-auto",
}: {
  nombre: string;
  valor: string;
  opciones: { value: string; label: string; grupo?: string }[];
  etiqueta?: string;
  ancho?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  return (
    <div className={`min-w-0 ${ancho}`}>
      <Desplegable
        ariaLabel={etiqueta}
        value={valor}
        opciones={opciones}
        onChange={(v) => {
          const p = new URLSearchParams(sp.toString());
          // Un valor vacío se conserva en la URL ("todos") para no volver al valor por defecto
          p.set(nombre, v);
          iniciarCarga();
          router.push(`${pathname}?${p.toString()}`);
        }}
      />
    </div>
  );
}
