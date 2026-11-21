"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtCompacto, fmtNumero } from "@/lib/format";
import type { UnidadIndicador } from "@/lib/types";

export interface Serie {
  key: string;
  nombre: string;
  color: string;
}

const EJE = { fontSize: 11.5, fill: "#5d6964" };

function TooltipCaja({
  active,
  payload,
  label,
  unidad,
}: {
  active?: boolean;
  payload?: { name: string; value: number | null; color: string }[];
  label?: string;
  unidad: UnidadIndicador;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-[12.5px] shadow-pop">
      <p className="mb-1 font-semibold text-ink">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 tabular text-ink-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {payload.length > 1 && <span className="flex-1">{p.name}</span>}
          <span className="font-semibold text-ink">{p.value === null || p.value === undefined ? "Sin dato" : fmtNumero(p.value, unidad)}</span>
        </p>
      ))}
    </div>
  );
}

/** Gráfico de tendencia de 12 meses (una o varias series). */
export function GraficoTendencia({
  datos,
  series,
  unidad,
  tipo = "linea",
  meta,
  alto = 240,
}: {
  datos: Record<string, string | number | null>[];
  series: Serie[];
  unidad: UnidadIndicador;
  tipo?: "linea" | "barra" | "area";
  meta?: number | null;
  alto?: number;
}) {
  const comunes = (
    <>
      <CartesianGrid vertical={false} stroke="#ebede7" />
      <XAxis dataKey="label" tick={EJE} tickLine={false} axisLine={{ stroke: "#dde1db" }} />
      <YAxis
        tick={EJE}
        tickLine={false}
        axisLine={false}
        width={unidad === "soles" ? 64 : 44}
        tickFormatter={(v: number) => fmtCompacto(v, unidad)}
        domain={unidad === "rating" ? [0, 5] : ["auto", "auto"]}
      />
      <Tooltip content={<TooltipCaja unidad={unidad} />} cursor={{ fill: "rgba(46,94,78,0.07)", stroke: "#dde1db" }} />
      {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />}
      {meta !== null && meta !== undefined && (
        <ReferenceLine y={meta} stroke="#2f7a43" strokeDasharray="5 4" label={{ value: "Meta", position: "insideTopRight", fill: "#2f7a43", fontSize: 11 }} />
      )}
    </>
  );

  return (
    <div style={{ height: alto }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {tipo === "barra" ? (
          <BarChart data={datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            {comunes}
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.nombre} fill={s.color} radius={[5, 5, 0, 0]} maxBarSize={28} />
            ))}
          </BarChart>
        ) : tipo === "area" && series.length === 1 ? (
          <AreaChart data={datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`g-${series[0].key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series[0].color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={series[0].color} stopOpacity={0} />
              </linearGradient>
            </defs>
            {comunes}
            <Area
              type="monotone"
              dataKey={series[0].key}
              name={series[0].nombre}
              stroke={series[0].color}
              strokeWidth={2.2}
              fill={`url(#g-${series[0].key})`}
              connectNulls={false}
              dot={{ r: 2.5, strokeWidth: 0, fill: series[0].color }}
              activeDot={{ r: 4.5 }}
            />
          </AreaChart>
        ) : (
          <LineChart data={datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            {comunes}
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.nombre}
                stroke={s.color}
                strokeWidth={2.2}
                dot={{ r: 2.5, strokeWidth: 0, fill: s.color }}
                activeDot={{ r: 4.5 }}
                connectNulls={false}
              />
            ))}
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

/** Mini gráfico para tarjetas. */
export function Sparkline({ valores, color = "#2e5e4e" }: { valores: (number | null)[]; color?: string }) {
  const datos = valores.map((v, i) => ({ i, v }));
  if (valores.filter((v) => v !== null).length < 2) return <div className="h-10" />;
  return (
    <div className="h-10 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={datos} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.8} dot={false} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
