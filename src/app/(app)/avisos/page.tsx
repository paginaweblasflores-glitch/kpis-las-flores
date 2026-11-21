import Link from "next/link";
import { BellOff } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo, obtenerDataset } from "@/lib/data";
import { alcance, calcularAlertas, TIPO_ALERTA_LABEL, type TipoAlerta } from "@/lib/alertas";
import { aniosDisponibles, leerPeriodo, param, type SearchParams } from "@/lib/periodo";
import { periodoLabel } from "@/lib/format";
import { PeriodoSelector } from "@/components/periodo-selector";
import { Card, EmpresaChip, PageHeader, Vacio, cx } from "@/components/ui";

export const metadata = { title: "Avisos" };

export default async function AvisosPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { anio, mes } = leerPeriodo(sp);
  const u = await requerirUsuario();
  const [cat, empresaSel, ds] = await Promise.all([obtenerCatalogo(), empresaSeleccionada(), obtenerDataset()]);
  const dsPropio = u.rol !== "gerencia" ? await obtenerDataset(true) : null;
  const { empresas, areas } = alcance(u, cat, empresaSel);
  const todas = calcularAlertas(cat, ds, dsPropio, u, empresas, areas, anio, mes);
  const tipo = (param(sp, "tipo") ?? "") as TipoAlerta | "";
  const alertas = tipo ? todas.filter((a) => a.tipo === tipo) : todas;
  const tipos = [...new Set(todas.map((a) => a.tipo))];

  return (
    <div className="mx-auto max-w-[1000px]">
      <PageHeader title="Avisos" subtitle={periodoLabel(anio, mes)}>
        <PeriodoSelector anio={anio} mes={mes} anios={aniosDisponibles()} />
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href={`/avisos?anio=${anio}&mes=${mes}`}
          className={cx("rounded-full border px-3.5 py-1.5 text-[13px] font-semibold", !tipo ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:bg-canvas")}
        >
          Todos <span className="ml-1 opacity-70">{todas.length}</span>
        </Link>
        {tipos.map((t) => (
          <Link
            key={t}
            href={`/avisos?anio=${anio}&mes=${mes}&tipo=${t}`}
            className={cx(
              "rounded-full border px-3.5 py-1.5 text-[13px] font-semibold",
              tipo === t ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:bg-canvas",
            )}
          >
            {TIPO_ALERTA_LABEL[t]} <span className="ml-1 opacity-70">{todas.filter((a) => a.tipo === t).length}</span>
          </Link>
        ))}
      </div>

      <Card>
        {alertas.length === 0 ? (
          <Vacio icon={<BellOff className="h-5 w-5" />} titulo="Sin avisos" texto="Todo en orden para el periodo seleccionado." />
        ) : (
          <ul className="divide-y divide-line-2">
            {alertas.map((a, i) => (
              <li key={i}>
                <Link href={a.href} className="flex flex-wrap items-start gap-3 px-5 py-3.5 transition hover:bg-tint">
                  <span
                    className={cx(
                      "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                      a.severidad === "alta" ? "bg-bad" : a.severidad === "media" ? "bg-warn" : "bg-faint",
                    )}
                  />
                  <div className="min-w-[220px] flex-1">
                    <p className="text-[14.5px] font-semibold text-ink">{a.titulo}</p>
                    <p className="text-[13px] text-ink-2">{a.detalle}</p>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      {TIPO_ALERTA_LABEL[a.tipo]} · {a.area.nombre}
                    </p>
                  </div>
                  <EmpresaChip empresa={a.empresa} className="text-[12px]" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
