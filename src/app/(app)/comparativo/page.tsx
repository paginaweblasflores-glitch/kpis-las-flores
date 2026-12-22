import { redirect } from "next/navigation";
import { GitCompareArrows, Grid3x3 } from "lucide-react";
import { requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo, obtenerDataset, resultadosEmpresa } from "@/lib/data";
import { aniosDisponibles, leerPeriodo, param, type SearchParams } from "@/lib/periodo";
import { MESES_CORTOS, fmtNumero, periodoLabel, ultimosMeses } from "@/lib/format";
import { veTodo } from "@/lib/permisos";
import { metaPara } from "@/lib/kpi";
import { PeriodoSelector } from "@/components/periodo-selector";
import { SelectorUrl } from "@/components/selector-url";
import { GraficoTendencia } from "@/components/charts";
import { colorSerie } from "@/lib/paleta";
import { textoCambio, textoPrincipal } from "@/components/kpi-card";
import { Card, CardHeader, EmpresaChip, PageHeader, SectionTitle, SemaforoBadge, Tendencia, cx } from "@/components/ui";

export const metadata = { title: "Comparativo corporativo" };

export default async function ComparativoPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { anio, mes } = leerPeriodo(sp);
  const u = await requerirUsuario();
  if (!veTodo(u)) redirect("/");
  const [cat, ds] = await Promise.all([obtenerCatalogo(), obtenerDataset()]);

  if (cat.empresas.length < 2) redirect("/"); // con un solo negocio no hay qué comparar

  const codigo = param(sp, "indicador") ?? "ventas_generadas";
  const ind = cat.indicadores.find((i) => i.codigo === codigo) ?? cat.indicadores[0];
  const meses = ultimosMeses(anio, mes, 12);
  const res = cat.empresas.map((e) => ({ e, x: resultadosEmpresa(cat, ds, e, [ind], anio, mes)[0] }));
  const datos = meses.map((m, i) => {
    const f: Record<string, string | number | null> = { label: `${MESES_CORTOS[m.mes - 1]} ${String(m.anio).slice(2)}` };
    for (const r of res) f[r.e.slug] = r.x.serie[i].valor;
    return f;
  });
  const meta = metaPara(cat.metas, ind.id, null);

  // Matriz de todos los indicadores
  const matriz = cat.empresas.map((e) => ({ e, res: resultadosEmpresa(cat, ds, e, cat.indicadores, anio, mes, 1) }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Comparativo corporativo"
      >
        <PeriodoSelector anio={anio} mes={mes} anios={aniosDisponibles()} />
        <SelectorUrl
          nombre="indicador"
          valor={ind.codigo}
          etiqueta="Indicador"
          ancho="w-full sm:w-[320px]"
          opciones={cat.indicadores.map((i) => ({ value: i.codigo, label: i.nombre, grupo: cat.areas.find((a) => a.id === i.area_id)?.nombre }))}
        />
      </PageHeader>

      <Card>
        <CardHeader
          icon={<GitCompareArrows className="h-[18px] w-[18px]" />}
          title={ind.nombre}
          subtitle={cat.areas.find((a) => a.id === ind.area_id)?.nombre}
        />
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="p-5">
            <GraficoTendencia
              datos={datos}
              series={cat.empresas.map((e, i) => ({ key: e.slug, nombre: e.nombre, color: colorSerie(i) }))}
              unidad={ind.unidad}
              tipo={ind.unidad === "soles" || ind.unidad === "numero" ? "barra" : "linea"}
              meta={meta?.activo ? meta.meta : null}
              alto={320}
            />
          </div>
          <div className="space-y-3 border-t border-line-2 p-5 lg:border-l lg:border-t-0">
            <p className="text-[12px] font-bold uppercase tracking-wider text-muted">{periodoLabel(anio, mes)}</p>
            {res.map(({ e, x }) => (
              <div key={e.id} className="rounded-xl border border-line-2 p-3">
                <div className="flex items-center justify-between">
                  <EmpresaChip empresa={e} />
                  <SemaforoBadge s={x.resultado.semaforo} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-end gap-2">
                  <p className={cx("text-[20px] font-bold tabular", x.resultado.principal === null ? "text-[16px] text-muted" : "text-ink")}>
                    {textoPrincipal(x.resultado)}
                  </p>
                  {x.resultado.principal !== null && (
                    <Tendencia texto={textoCambio(x.resultado)} favorable={x.resultado.favorable} cambio={x.resultado.variacion} className="mb-1" />
                  )}
                </div>
                {x.resultado.extras.map((q) => (
                  <p key={q.label} className="text-[12px] text-muted">
                    {q.label}: {q.texto ?? fmtNumero(q.valor, q.unidad === "posicion" ? "posicion" : q.unidad)}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>

      <SectionTitle icon={<Grid3x3 className="h-4 w-4" />}>Matriz corporativa · {periodoLabel(anio, mes)}</SectionTitle>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[13px]">
            <thead>
              <tr className="border-b border-line-2 text-left text-[11.5px] uppercase tracking-wider text-muted">
                <th className="px-5 py-3 font-semibold">Área</th>
                <th className="px-3 py-3 font-semibold">Indicador</th>
                {cat.empresas.map((e) => (
                  <th key={e.id} className="px-3 py-3 font-semibold normal-case tracking-normal">
                    <EmpresaChip empresa={e} className="text-[12px]" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cat.areas.map((a) => {
                const inds = cat.indicadores.filter((i) => i.area_id === a.id);
                return inds.map((i, k) => (
                  <tr key={i.id} className={cx("border-b border-line-2", k === 0 && "border-t-2 border-t-line")}>
                    {k === 0 && (
                      <td rowSpan={inds.length} className="px-5 py-2.5 align-top font-semibold text-ink">
                        {a.nombre}
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-ink-2">{i.nombre}</td>
                    {matriz.map(({ e, res: rs }) => {
                      const r = rs.find((z) => z.indicador.id === i.id)!.resultado;
                      return (
                        <td key={e.id} className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={cx("font-bold tabular", r.principal === null ? "font-medium text-muted" : "text-ink")}>{textoPrincipal(r)}</span>
                            {r.principal !== null && <Tendencia texto={textoCambio(r)} favorable={r.favorable} cambio={r.variacion} />}
                            <SemaforoBadge s={r.semaforo} punto />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
