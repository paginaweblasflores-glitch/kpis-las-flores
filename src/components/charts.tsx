"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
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
import { COLOR_UNICO, NEUTRO } from "@/lib/paleta";

export interface Serie {
  key: string;
  nombre: string;
  color: string;
}

const EJE = { fontSize: 12, fill: NEUTRO.texto };
/** La leyenda va en el color del texto; el punto de color ya identifica la serie */
const textoLeyenda = (valor: string) => <span style={{ color: NEUTRO.texto }}>{valor}</span>;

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
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-[13px] shadow-pop">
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
      <CartesianGrid vertical={false} stroke={NEUTRO.grilla} />
      <XAxis dataKey="label" tick={EJE} tickLine={false} axisLine={{ stroke: NEUTRO.eje }} />
      <YAxis
        tick={EJE}
        tickLine={false}
        axisLine={false}
        width={unidad === "soles" ? 64 : 44}
        tickFormatter={(v: number) => fmtCompacto(v, unidad)}
        domain={unidad === "rating" ? [0, 5] : tipo === "barra" ? [0, "auto"] : ["auto", "auto"]}
      />
      <Tooltip content={<TooltipCaja unidad={unidad} />} cursor={{ fill: NEUTRO.cursor, stroke: NEUTRO.eje }} />
      {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13, paddingTop: 8 }} formatter={textoLeyenda} />}
      {meta !== null && meta !== undefined && (
        <ReferenceLine y={meta} stroke={NEUTRO.meta} strokeDasharray="5 4" label={{ value: "Meta", position: "insideTopRight", fill: NEUTRO.meta, fontSize: 12 }} />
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
              <Bar key={s.key} dataKey={s.key} name={s.nombre} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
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
export function Sparkline({ valores, color = COLOR_UNICO }: { valores: (number | null)[]; color?: string }) {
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

/**
 * Gráfico por fecha con línea de tendencia (mínimos cuadrados).
 * Barras para lo que se acumula (ventas), líneas para totales (CRM, seguidores).
 */
export function GraficoDiario({
  datos,
  series,
  unidad,
  tipo,
  alto = 280,
  leyenda = true,
  grosorLinea = 2.2,
  mostrarTendencia = true,
}: {
  datos: Record<string, string | number | null>[];
  series: Serie[];
  unidad: UnidadIndicador;
  tipo: "barra" | "linea";
  alto?: number;
  /** false en gráficos pequeños que ya llevan el nombre arriba */
  leyenda?: boolean;
  grosorLinea?: number;
  mostrarTendencia?: boolean;
}) {
  // Tendencia de la suma de las series (o de la única serie)
  const ys = datos.map((d) => {
    const vals = series.map((s) => d[s.key]).filter((v): v is number => typeof v === "number");
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  });
  const pts = ys.map((y, x) => ({ x, y })).filter((p): p is { x: number; y: number } => p.y !== null);
  let tendencia: (number | null)[] = datos.map(() => null);
  if (pts.length >= 2) {
    const n = pts.length;
    const mx = pts.reduce((a, p) => a + p.x, 0) / n;
    const my = pts.reduce((a, p) => a + p.y, 0) / n;
    const den = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
    const m = den ? pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / den : 0;
    const b = my - m * mx;
    tendencia = datos.map((_, x) => m * x + b);
  }
  const conTendencia = datos.map((d, i) => ({ ...d, __t: tendencia[i] }));
  const multi = series.length > 1;

  return (
    <div style={{ height: alto }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={conTendencia} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={NEUTRO.grilla} />
          <XAxis dataKey="label" tick={EJE} tickLine={false} axisLine={{ stroke: NEUTRO.eje }} minTickGap={12} />
          <YAxis
            tick={EJE}
            tickLine={false}
            axisLine={false}
            width={unidad === "soles" ? 64 : 56}
            // Totales como el CRM (8 900, 8 950): cifra completa; «8.9k» repetido no dice nada
            tickFormatter={(v: number) => (unidad === "numero" ? fmtNumero(Math.round(v), "numero") : fmtCompacto(v, unidad))}
            allowDecimals={unidad !== "numero"}
            // Porcentajes en escala de 0 a 100 %: un 0 % no aparece como «0 a 4 %»
            domain={unidad === "rating" ? [0, 5] : unidad === "porcentaje" ? [0, (max: number) => Math.max(100, max)] : tipo === "linea" ? ["auto", "auto"] : [0, "auto"]}
          />
          <Tooltip content={<TooltipCaja unidad={unidad} />} cursor={{ fill: NEUTRO.cursor, stroke: NEUTRO.eje }} />
          {leyenda && (multi || pts.length >= 3) && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13, paddingTop: 8 }} formatter={textoLeyenda} />}
          {series.map((s) =>
            tipo === "barra" ? (
              <Bar key={s.key} dataKey={s.key} name={s.nombre} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={30} stackId={multi ? "a" : undefined} />
            ) : (
              <Line key={s.key} type="linear" dataKey={s.key} name={s.nombre} stroke={s.color} strokeWidth={grosorLinea} dot={{ r: 3, strokeWidth: 0, fill: s.color }} activeDot={{ r: 5 }} connectNulls />
            ),
          )}
          {/* Con 2 puntos la tendencia es la misma línea: se muestra desde 3 */}
          {mostrarTendencia && pts.length >= 3 && !multi && (
            <Line type="linear" dataKey="__t" name="Tendencia" stroke={NEUTRO.tendencia} strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={false} legendType="plainline" />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
