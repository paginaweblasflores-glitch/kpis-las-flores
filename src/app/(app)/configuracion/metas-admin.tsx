"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Target } from "lucide-react";
import { Card, CardHeader, btnSm, cx, inputSmCls } from "@/components/ui";
import { AreaIcon } from "@/components/iconos";
import { Desplegable } from "@/components/desplegable";
import { guardarMeta } from "./actions";
import type { Area, Indicador, Meta } from "@/lib/types";

interface Fila {
  operador: ">=" | "<=";
  meta: string;
  tolerancia: string;
  activo: boolean;
}

const UNIDAD: Record<string, string> = { porcentaje: "%", soles: "S/", numero: "", rating: "/\u00a05" };

export function MetasAdmin({ indicadores, areas, metas, editable }: { indicadores: Indicador[]; areas: Area[]; metas: Meta[]; editable: boolean }) {
  const [filas, setFilas] = useState<Record<number, Fila>>(() =>
    Object.fromEntries(
      indicadores.map((i) => {
        const m = metas.find((x) => x.indicador_id === i.id);
        return [
          i.id,
          {
            operador: m?.operador ?? (i.sentido === "menor" ? "<=" : ">="),
            meta: m ? String(m.meta) : "",
            tolerancia: m ? String(m.tolerancia) : "5",
            activo: m?.activo ?? false,
          },
        ];
      }),
    ),
  );
  const [msg, setMsg] = useState<Record<number, { ok: boolean; t: string }>>({});
  const [pendiente, start] = useTransition();
  const router = useRouter();

  const guardar = (id: number) => {
    const f = filas[id];
    if (f.meta.trim() === "") {
      setMsg((m) => ({ ...m, [id]: { ok: false, t: "Ingresa la meta" } }));
      return;
    }
    start(async () => {
      const r = await guardarMeta({ indicador_id: id, operador: f.operador, meta: Number(f.meta), tolerancia: Number(f.tolerancia || 0), activo: f.activo });
      setMsg((m) => ({ ...m, [id]: { ok: r.ok, t: r.ok ? r.mensaje! : r.error! } }));
      if (r.ok) router.refresh();
    });
  };

  const set = (id: number, p: Partial<Fila>) => setFilas((f) => ({ ...f, [id]: { ...f[id], ...p } }));

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          icon={<Target className="h-[18px] w-[18px]" />}
          title="Metas y semáforos"
          subtitle={editable ? "Verde: cumple · Amarillo: dentro de la tolerancia · Rojo: fuera de meta" : "Solo lectura"}
        />
      </Card>

      {areas.map((a) => {
        const indicadoresArea = indicadores.filter((i) => i.area_id === a.id);
        if (!indicadoresArea.length) return null;

        return (
          <Card key={a.id} className="overflow-hidden">
            <CardHeader
              icon={<AreaIcon icono={a.icono} className="h-[18px] w-[18px]" />}
              title={a.nombre}
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-[13px]">
                <thead>
                  <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
                    <th className="px-5 py-2.5 font-semibold">Indicador</th>
                    <th className="px-3 py-2.5 font-semibold">Se evalúa sobre</th>
                    <th className="px-3 py-2.5 font-semibold">Condición</th>
                    <th className="px-3 py-2.5 font-semibold">Meta</th>
                    <th className="px-3 py-2.5 font-semibold">Tolerancia</th>
                    <th className="px-3 py-2.5 font-semibold">Semáforo</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {indicadoresArea.map((i) => {
                  const f = filas[i.id];
                  return (
                    <tr key={i.id} className="border-b border-line-2 last:border-0">
                      <td className="px-5 py-2">
                        <p className="font-semibold text-ink">{i.nombre}</p>
                      </td>
                      <td className="px-3 py-2 text-[12px] text-ink-2">
                        {i.calculo === "saldo" ? "% de resolución" : i.calculo === "ratio" ? (i.unidad === "soles" ? "Promedio" : i.sentido === "menor" ? "% del total" : "% de cumplimiento") : i.calculo === "rating" ? "Calificación" : "Valor del mes"}
                      </td>
                      <td className="px-3 py-2">
                        <Desplegable
                          variante="campoSm"
                          ariaLabel={`Condición de ${i.nombre}`}
                          disabled={!editable}
                          value={f.operador}
                          onChange={(v) => set(i.id, { operador: v as ">=" | "<=" })}
                          opciones={[
                            { value: ">=", label: "≥ mín." },
                            { value: "<=", label: "≤ máx." },
                          ]}
                          className="w-[104px]"
                          anchoMin={120}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <input disabled={!editable} type="number" step="any" value={f.meta} onChange={(e) => set(i.id, { meta: e.target.value })} className={cx(inputSmCls, "w-[100px] tabular")} />
                          <span className="text-[12px] text-muted">{UNIDAD[i.unidad]}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <input disabled={!editable} type="number" step="any" min={0} value={f.tolerancia} onChange={(e) => set(i.id, { tolerancia: e.target.value })} className={cx(inputSmCls, "w-[80px] tabular")} />
                      </td>
                      <td className="px-3 py-2">
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <input disabled={!editable} type="checkbox" checked={f.activo} onChange={(e) => set(i.id, { activo: e.target.checked })} className="peer sr-only" />
                          <span className="relative h-5 w-9 rounded-full bg-line transition peer-checked:bg-ok after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
                          <span className="text-[12px] font-semibold text-ink-2">{f.activo ? "Aprobada" : "Propuesta"}</span>
                        </label>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {editable && (
                          <button onClick={() => guardar(i.id)} disabled={pendiente} className={btnSm.secondary}>
                            Guardar
                          </button>
                        )}
                        {msg[i.id] && <p className={cx("mt-1 text-[12px]", msg[i.id].ok ? "text-ok" : "text-bad")}>{msg[i.id].t}</p>}
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
