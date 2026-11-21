"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";

/** Select que escribe su valor en un parámetro de la URL. */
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
  const grupos = [...new Set(opciones.map((o) => o.grupo ?? ""))];

  return (
    <label className={`relative inline-flex items-center ${ancho}`}>
      {etiqueta && <span className="sr-only">{etiqueta}</span>}
      <select
        aria-label={etiqueta}
        value={valor}
        onChange={(e) => {
          const p = new URLSearchParams(sp.toString());
          // Un valor vacío se conserva en la URL ("todos") para no volver al valor por defecto
          p.set(nombre, e.target.value);
          router.push(`${pathname}?${p.toString()}`);
        }}
        className="h-11 w-full cursor-pointer appearance-none rounded-xl border-[1.5px] border-field-line bg-field pl-3.5 pr-9 text-[14px] font-medium text-ink outline-none transition hover:border-[#93a39a] focus:border-brand focus:ring-4 focus:ring-brand/15"
      >
        {grupos.length > 1
          ? grupos.map((g) => (
              <optgroup key={g} label={g}>
                {opciones
                  .filter((o) => (o.grupo ?? "") === g)
                  .map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
              </optgroup>
            ))
          : opciones.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted" />
    </label>
  );
}
