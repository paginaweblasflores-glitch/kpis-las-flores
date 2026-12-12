"use client";

import { useState } from "react";
import { DIAS } from "@/lib/inocuidad/cronograma";

/** Campos de la frecuencia: los días de la semana o el día del mes aparecen solo cuando corresponden. */
export function CamposFrecuencia({ fecha }: { fecha: string }) {
  const [frecuencia, setFrecuencia] = useState("unica");
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="frecuencia">
            Se repite
          </label>
          <select id="frecuencia" name="frecuencia" value={frecuencia} onChange={(e) => setFrecuencia(e.target.value)} className="field">
            <option value="unica">Una sola vez</option>
            <option value="diaria">Todos los días</option>
            <option value="semanal">Cada semana</option>
            <option value="mensual">Cada mes</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="hora">
            Hora <span className="font-normal text-subtle">(opcional)</span>
          </label>
          <input id="hora" name="hora" type="time" className="field" />
        </div>
      </div>
      {frecuencia === "semanal" && (
        <fieldset>
          <legend className="label">Días</legend>
          <div className="flex flex-wrap gap-1.5">
            {DIAS.map((d, i) => (
              <label key={d} className="cursor-pointer">
                <input type="checkbox" name="dias_semana" value={i + 1} className="peer sr-only" />
                <span className="grid h-8 w-10 place-items-center rounded-md border border-line-strong text-[12px] font-medium text-muted transition-colors hover:border-dusty peer-checked:border-brand-500 peer-checked:bg-brand-500/15 peer-checked:text-brand-texto peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
                  {d}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {frecuencia === "mensual" && (
        <div>
          <label className="label" htmlFor="dia_mes">
            Día del mes
          </label>
          <input id="dia_mes" name="dia_mes" type="number" min={1} max={31} required defaultValue={Number(fecha.slice(8))} className="field" />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="fecha_inicio">
            {frecuencia === "unica" ? "Fecha" : "Desde"}
          </label>
          <input id="fecha_inicio" name="fecha_inicio" type="date" required defaultValue={fecha} className="field" />
        </div>
        {frecuencia !== "unica" && (
          <div>
            <label className="label" htmlFor="fecha_fin">
              Hasta <span className="font-normal text-subtle">(opcional)</span>
            </label>
            <input id="fecha_fin" name="fecha_fin" type="date" className="field" />
          </div>
        )}
      </div>
    </>
  );
}
