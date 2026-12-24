import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ClipboardPen } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { crearLector, obtenerCatalogo, obtenerDataset, registroDe, responsableDeArea, resultadosEmpresa } from "@/lib/data";
import { aniosDisponibles, leerPeriodo, type SearchParams } from "@/lib/periodo";
import { MESES_CORTOS, fmtNumero, periodoLabel, ultimosMeses } from "@/lib/format";
import { puedeRegistrar, puedeVerArea, veTodo } from "@/lib/permisos";
import { calcular, metaPara } from "@/lib/kpi";
import { PeriodoSelector } from "@/components/periodo-selector";
import { GraficoTendencia } from "@/components/charts";
import { COLOR_UNICO, colorSerie } from "@/lib/paleta";
import { KpiCard, textoCambio, textoPrincipal } from "@/components/kpi-card";
import { AreaIcon } from "@/components/iconos";
import { EvidenciaEnlaces } from "@/components/evidencia";
import { Card, EmpresaChip, EstadoBadge, PageHeader, Tendencia, btn, cx } from "@/components/ui";
import type { Indicador } from "@/lib/types";
import { esDiaria, hoyLima } from "@/lib/diario";
import { AreaDiaria, Responsable } from "./area-diaria";
import { ResumenProyectos } from "./resumen-proyectos";
import { INDICADORES_DEL_MODULO } from "@/lib/modulos";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = await obtenerCatalogo();
  return { title: cat.areas.find((a) => a.slug === slug)?.nombre ?? "Indicadores" };
}

export default async function AreaPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SearchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const { anio, mes } = leerPeriodo(sp);
  const [u, cat] = await Promise.all([requerirUsuario(), obtenerCatalogo()]);
  const area = cat.areas.find((a) => a.slug === slug);
  if (!area) notFound();
  if (!puedeVerArea(u, area.id)) redirect("/");
  // Ventas y Marketing: vista por fechas (de fecha a fecha) con tendencia diaria
  if (esDiaria(area)) {
    const sel = await empresaSeleccionada();
    const emps = sel === "global" ? cat.empresas : cat.empresas.filter((e) => e.slug === sel);
    const responsable = await responsableDeArea(area.id, (emps[0] ?? cat.empresas[0]).id);
    return (
      <AreaDiaria
        area={area}
        empresas={emps.length ? emps : cat.empresas}
        global={sel === "global" || !emps.length}
        indicadores={cat.indicadores.filter((i) => i.area_id === area.id)}
        sp={sp}
        puedeRegistrar={puedeRegistrar(u, area.id) && cat.indicadores.some((i) => i.area_id === area.id && !INDICADORES_DEL_MODULO.includes(i.codigo))}
        responsable={responsable}
        anual={veTodo(u)}
        gerencia={u.rol === "gerencia"}
        propia={u.area_id === area.id}
        arriba={area.slug === "sistemas" ? <ResumenProyectos empresaId={emps.length === 1 ? emps[0].id : undefined} hoy={hoyLima()} /> : undefined}
      />
    );
  }

  const [empresaSel, ds] = await Promise.all([empresaSeleccionada(), obtenerDataset()]);

  const global = empresaSel === "global";
  const empresas = global ? cat.empresas : cat.empresas.filter((e) => e.slug === empresaSel);
  const responsable = await responsableDeArea(area.id, (empresas[0] ?? cat.empresas[0]).id);
  const inds = cat.indicadores.filter((i) => i.area_id === area.id);
  const meses = ultimosMeses(anio, mes, 12);
  const qs = `anio=${anio}&mes=${mes}`;

  return (
    <div className="w-full">
      <PageHeader
        title={area.nombre}
        subtitle={
          <>
            <span className="font-semibold text-ink">{global ? "Toda la corporación" : empresas[0].nombre}</span> · {periodoLabel(anio, mes)}
            <Responsable nombre={responsable} />
          </>
        }
      >
        <PeriodoSelector anio={anio} mes={mes} anios={aniosDisponibles()} />
        {puedeRegistrar(u, area.id) && (
          <Link href={`/registrar?${qs}`} className={btn.primary}>
            <ClipboardPen className="h-4 w-4" /> Registrar datos
          </Link>
        )}
      </PageHeader>

      {/* Estado del área por empresa */}
      <div className="mb-6 flex flex-wrap gap-2">
        {empresas.map((e) => {
          const reg = registroDe(ds, e.id, area.id, anio, mes);
          return (
            <div key={e.id} className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2 shadow-card">
              <EmpresaChip empresa={e} />
              <EstadoBadge estado={reg?.estado ?? null} />
              {reg?.responsable && <span className="text-[12px] text-muted">· {reg.responsable}</span>}
            </div>
          );
        })}
      </div>

      <div className="space-y-6">
        {inds.map((ind) => (
          <Card key={ind.id} className="overflow-hidden">
            <div className="flex flex-wrap items-start gap-3 border-b border-line-2 px-5 py-4">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand">
                <AreaIcon icono={area.icono} className="h-[18px] w-[18px]" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-bold text-ink">{ind.nombre}</h2>
              </div>
            </div>

            {global ? <DetalleGlobal ind={ind} /> : <DetalleEmpresa ind={ind} />}
          </Card>
        ))}
      </div>
    </div>
  );

  function DetalleGlobal({ ind }: { ind: Indicador }) {
    const res = empresas.map((e) => ({ e, x: resultadosEmpresa(cat, ds, e, [ind], anio, mes)[0] }));
    const datos = meses.map((m, i) => {
      const fila: Record<string, string | number | null> = { label: `${MESES_CORTOS[m.mes - 1]} ${String(m.anio).slice(2)}` };
      for (const r of res) fila[r.e.slug] = r.x.serie[i].valor;
      return fila;
    });
    const meta = metaPara(cat.metas, ind.id, null);
    return (
      <div className="grid grid-cols-1 gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-1">
          {res.map(({ e, x }) => (
            <div key={e.id} className="rounded-xl border border-line-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <EmpresaChip empresa={e} />
                <EstadoBadge estado={x.resultado.estado} />
              </div>
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <p className={cx("text-[22px] font-bold tabular", x.resultado.principal === null ? "text-[18px] text-muted" : "text-ink")}>
                  {textoPrincipal(x.resultado)}
                </p>
                {x.resultado.principal !== null && (
                  <Tendencia texto={textoCambio(x.resultado)} favorable={x.resultado.favorable} cambio={x.resultado.variacion} className="mb-1" />
                )}
              </div>
              <p className="text-[12px] text-muted">
                {[x.resultado.detalle, ...x.resultado.extras.map((q) => `${q.label}: ${q.texto ?? fmtNumero(q.valor, q.unidad === "posicion" ? "posicion" : q.unidad)}`)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          ))}
        </div>
        <div className="border-t border-line-2 p-4 lg:border-l lg:border-t-0">
          <GraficoTendencia
            datos={datos}
            series={empresas.map((e) => ({ key: e.slug, nombre: e.nombre, color: colorSerie(cat.empresas.findIndex((x) => x.id === e.id)) }))}
            unidad={ind.unidad}
            meta={meta?.activo ? meta.meta : null}
            alto={280}
          />
        </div>
      </div>
    );
  }

  function DetalleEmpresa({ ind }: { ind: Indicador }) {
    const e = empresas[0];
    const x = resultadosEmpresa(cat, ds, e, [ind], anio, mes)[0];
    const leer = crearLector(cat, ds, e.id);
    const porCodigo = new Map(cat.indicadores.map((i) => [i.codigo, i]));
    const meta = metaPara(cat.metas, ind.id, e.id);
    const datos = x.serie.map((s) => ({ label: `${MESES_CORTOS[s.mes - 1]} ${String(s.anio).slice(2)}`, v: s.valor }));
    const filas = [...meses].reverse().map((m) => {
      const pt = leer(ind.codigo, m.anio, m.mes);
      const r = calcular(ind, leer, m.anio, m.mes, { porCodigo, meta });
      return { m, pt, r };
    });

    return (
      <>
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="p-4">
            <KpiCard indicador={ind} resultado={x.resultado} sinTitulo />
          </div>
          <div className="border-t border-line-2 p-4 lg:border-l lg:border-t-0">
            <GraficoTendencia
              datos={datos}
              series={[{ key: "v", nombre: ind.nombre, color: COLOR_UNICO }]}
              unidad={ind.unidad}
              tipo={ind.unidad === "soles" || ind.unidad === "numero" ? "barra" : "area"}
              meta={meta?.activo ? meta.meta : null}
              alto={300}
            />
          </div>
        </div>
        <details className="group border-t border-line-2">
          <summary className="cursor-pointer select-none px-5 py-3 text-[13px] font-semibold text-ink-2 hover:bg-tint">
            Ver datos registrados de los últimos 12 meses
          </summary>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
                  <th className="px-5 py-2 font-semibold">Mes</th>
                  {ind.campos.map((c) => (
                    <th key={c.key} className="px-3 py-2 font-semibold">
                      {c.grupo ? `${c.grupo} · ` : ""}
                      {c.label}
                    </th>
                  ))}
                  <th className="px-3 py-2 font-semibold">Resultado</th>
                  <th className="px-3 py-2 font-semibold">Vs. anterior</th>
                  <th className="px-3 py-2 font-semibold">Estado</th>
                  <th className="px-3 py-2 font-semibold">Evidencia</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(({ m, pt, r }) => (
                  <tr key={`${m.anio}-${m.mes}`} className="border-b border-line-2 last:border-0">
                    <td className="px-5 py-2 font-medium text-ink">{periodoLabel(m.anio, m.mes)}</td>
                    {ind.campos.map((c) => {
                      const v = pt?.valores[c.key];
                      return (
                        <td key={c.key} className="px-3 py-2 tabular text-ink-2">
                          {v === null || v === undefined ? <span className="text-muted">{pt ? (c.opcional ? "—" : "Pendiente") : "—"}</span> : fmtNumero(v, c.unidad)}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 font-semibold tabular text-ink">{pt ? textoPrincipal(r) : "—"}</td>
                    <td className="px-3 py-2 tabular">{pt && r.principal !== null ? <Tendencia texto={textoCambio(r)} favorable={r.favorable} cambio={r.variacion} /> : "—"}</td>
                    <td className="px-3 py-2">{pt ? <EstadoBadge estado={pt.estado} /> : <EstadoBadge estado={null} />}</td>
                    <td className="px-3 py-2">
                      <EvidenciaEnlaces texto={pt?.evidencia} compacto />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </>
    );
  }
}
