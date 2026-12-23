import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, ClipboardCheck, ClipboardPen, Gauge, LayoutGrid } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo, obtenerDataset, registroDe, resultadosEmpresa } from "@/lib/data";
import { alcance, calcularAlertas, TIPO_ALERTA_LABEL } from "@/lib/alertas";
import { aniosDisponibles, etiquetaVista, leerPeriodo, leerVista, rangoDeParte, type SearchParams } from "@/lib/periodo";
import { MESES_CORTOS, fmtCompacto, fmtNumero, periodoLabel } from "@/lib/format";
import { puedeRegistrar, veTodo } from "@/lib/permisos";
import { PeriodoSelector } from "@/components/periodo-selector";
import { SelectorVista } from "@/components/selector-vista";
import { TablaMeses } from "@/components/tabla-meses";
import { Cifra } from "@/components/cifra";
import { textoCambio, textoPrincipal } from "@/components/kpi-card";
import { AreaIcon } from "@/components/iconos";
import { BotonVerAvisos } from "@/components/avisos-campana";
import { Card, CardHeader, EmpresaChip, EstadoBadge, PageHeader, SectionTitle, SemaforoBadge, Tendencia, btn, cx } from "@/components/ui";
import type { Empresa } from "@/lib/types";
import { esDiaria, hoyLima, partesFecha } from "@/lib/diario";
import { db } from "@/lib/supabase";
import { INDICADORES_DEL_MODULO, rutaSeccion, seccionesDeArea } from "@/lib/modulos";

export const metadata = { title: "Panel principal" };

/** Indicadores destacados para Gerencia. */
const DESTACADOS = ["ventas_generadas", "satisfaccion_postventa", "costo_personal", "gastos_operativos", "seguidores_redes"];

export default async function PanelPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const u = await requerirUsuario();
  // Gerencia no usa el panel: entra directo a los indicadores de las áreas
  if (u.rol === "gerencia") redirect("/areas/ventas");
  const [cat, empresaSel, ds, dsPropio] = await Promise.all([obtenerCatalogo(), empresaSeleccionada(), obtenerDataset(), obtenerDataset(true)]);
  // Ventas y Marketing registran a diario: por defecto ven el mes en curso (el resto, el mes cerrado)
  const areaDiaria = !veTodo(u) && esDiaria(cat.areas.find((a) => a.id === u.area_id));
  // Si todas las áreas registran por día, Gerencia y Administración también ven el mes en curso
  const todoDiario = veTodo(u) && cat.areas.every((a) => esDiaria(a));
  const hoyP = partesFecha(hoyLima());
  const periodoInicial = (areaDiaria || todoDiario) && !sp.anio && !sp.mes ? { anio: hoyP.anio, mes: hoyP.mes } : leerPeriodo(sp);
  // Gerencia y Administración: por Mes, Bimestre, Trimestre o Año (por defecto, el año en curso)
  const hoy = hoyLima();
  const vistaSel = veTodo(u) ? leerVista(sp, hoy) : null;
  const anio = vistaSel ? vistaSel.anio : periodoInicial.anio;
  const mes = vistaSel ? vistaSel.meses[vistaSel.meses.length - 1] : periodoInicial.mes;
  const periodosVista = (vistaSel ? vistaSel.meses : [mes]).map((mesVista) => ({ anio, mes: mesVista }));
  const variosMeses = periodosVista.length > 1;
  const etiquetaPeriodo = vistaSel ? etiquetaVista(vistaSel.anio, vistaSel.vista, vistaSel.n) : periodoLabel(anio, mes);
  // «Ver detalle» abre el área con las mismas fechas del periodo elegido
  const rangoVista = vistaSel ? rangoDeParte(vistaSel.anio, vistaSel.vista, vistaSel.n, hoy) : null;
  const qsDetalle = (anioP: number, mesP: number) => (rangoVista ? `desde=${rangoVista.desde}&hasta=${rangoVista.hasta}` : `anio=${anioP}&mes=${mesP}`);
  const { empresas, areas } = alcance(u, cat, empresaSel);
  const global = empresaSel === "global";
  const qs = `anio=${anio}&mes=${mes}`;

  const alertas = [...new Map(
    periodosVista.flatMap((p) => calcularAlertas(cat, ds, dsPropio, u, empresas, areas, p.anio, p.mes)).map((a) => [a.clave, a] as const),
  ).values()];

  // Estado de reportes del mes (solo áreas con reporte mensual)
  const miArea = areas.find((a) => a.id === u.area_id) ?? null;
  const diaria = !veTodo(u) && esDiaria(miArea);
  // Si todos sus indicadores los llena el módulo del área, los accesos van al módulo y no a «Registrar datos»
  const conModulo = miArea && seccionesDeArea(miArea.slug).length > 0 && cat.indicadores.filter((i) => i.area_id === miArea.id).every((i) => INDICADORES_DEL_MODULO.includes(i.codigo));
  const tarea = conModulo ? seccionesDeArea(miArea.slug).find((s) => s.slug === "inspeccion") : undefined;
  const rutaTarea = tarea && miArea ? rutaSeccion(miArea.slug, tarea) : null;
  const celdasDeMes = (mesVista: number) => empresas.flatMap((e) =>
    areas.filter((a) => !esDiaria(a)).map((a) => {
      const reg = registroDe(a.id === u.area_id && dsPropio ? dsPropio : ds, e.id, a.id, anio, mesVista);
      return { e, a, estado: reg?.estado ?? null, observacion: reg?.observacion ?? null };
    }),
  );
  const celdas = celdasDeMes(mes);
  const estadosPorPeriodo = periodosVista.map((p) => {
    const registros = celdasDeMes(p.mes);
    return {
      ...p,
      celdas: registros,
      total: registros.length,
      enviados: registros.filter((c) => c.estado && c.estado !== "borrador").length,
      validados: registros.filter((c) => c.estado === "validado").length,
      observados: registros.filter((c) => c.estado === "observado").length,
    };
  });
  // Área con registro diario: cuántos registros hizo hoy en cada negocio
  let registrosHoy = new Map<number, number>();
  if (diaria && miArea) {
    const { data } = await db().from("movimientos").select("empresa_id").eq("area_id", miArea.id).eq("fecha", hoyLima()).eq("tipo", "registro");
    registrosHoy = (data ?? []).reduce((m, r) => m.set(r.empresa_id, (m.get(r.empresa_id) ?? 0) + 1), new Map<number, number>());
  }

  // Gerencia y Administración: registros de hoy de cada área con registro diario, por negocio
  const areasDiarias = veTodo(u) ? areas.filter((a) => esDiaria(a)) : [];
  const hoyPorArea = new Map<string, number>();
  if (areasDiarias.length) {
    const { data } = await db()
      .from("movimientos")
      .select("area_id, empresa_id")
      .eq("fecha", hoyLima())
      .eq("tipo", "registro")
      .in("area_id", areasDiarias.map((a) => a.id))
      .in("empresa_id", empresas.map((e) => e.id));
    for (const r of data ?? []) hoyPorArea.set(`${r.area_id}|${r.empresa_id}`, (hoyPorArea.get(`${r.area_id}|${r.empresa_id}`) ?? 0) + 1);
  }

  const subtitulo = (
    <>
      <span className="font-semibold text-ink">{global ? "Toda la corporación" : empresas[0].nombre}</span> · {etiquetaPeriodo}
    </>
  );

  return (
    <div className="w-full">
      <PageHeader title="Panel principal" subtitle={subtitulo}>
        {vistaSel ? (
          <SelectorVista anio={vistaSel.anio} vista={vistaSel.vista} n={vistaSel.n} hoy={hoy} modo="periodo" />
        ) : (
          <PeriodoSelector anio={anio} mes={mes} anios={aniosDisponibles()} />
        )}
        {puedeRegistrar(u) && cat.indicadores.some((i) => i.area_id === u.area_id) && (
          <Link href={rutaTarea ?? `/registrar?${qs}`} className={btn.primary}>
            <ClipboardPen className="h-4 w-4" /> {tarea ? tarea.nombre : diaria ? "Registrar hoy" : `Registrar ${periodoLabel(anio, mes)}`}
          </Link>
        )}
      </PageHeader>

      {/* Estado del reporte: un solo nicho con la banda segmentada */}
      {veTodo(u) ? (
        <>
          {/* Áreas con reporte mensual: avance del cierre (solo si queda alguna) */}
          {estadosPorPeriodo.map((p) => p.total > 0 && (
            <div key={`estado-${p.mes}`}>
              <SectionTitle icon={<ClipboardCheck className="h-4 w-4" />}>Estado del reporte · {periodoLabel(p.anio, p.mes)}</SectionTitle>
              <BandaEstado total={p.total} validados={p.validados} porValidar={p.enviados - p.validados - p.observados} observados={p.observados} />
            </div>
          ))}
          {/* Áreas con registro diario: quién registró hoy */}
          {areasDiarias.length > 0 && (
            <>
              <SectionTitle icon={<ClipboardCheck className="h-4 w-4" />}>Registros de hoy por área</SectionTitle>
              {empresas.length === 1 ? (
                <Card>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                    {areasDiarias.map((a) => {
                      const n = hoyPorArea.get(`${a.id}|${empresas[0].id}`) ?? 0;
                      return (
                        <li key={a.id} className="-mr-px -mb-px border-r border-b border-line-2">
                          <Link href={`/areas/${a.slug}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-tint">
                            <span className={cx("grid size-9 shrink-0 place-items-center rounded-lg", n ? "bg-brand text-white" : "bg-card-2 text-subtle")}>
                              <AreaIcon icono={a.icono} className="h-[18px] w-[18px]" />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink">{a.nombre}</span>
                            {n ? (
                              <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-ok">
                                <span className="h-2 w-2 rounded-full bg-ok" /> {n} {n === 1 ? "registro" : "registros"}
                              </span>
                            ) : (
                              <span className="shrink-0 text-[13px] text-muted">Sin registros</span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ) : (
              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full sm:min-w-[520px] text-[14px]">
                    <thead>
                      <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
                        <th className="px-5 py-2.5 font-semibold">Área</th>
                        {empresas.map((e) => (
                          <th key={e.id} className="px-3 py-2.5 font-semibold">
                            {global ? <EmpresaChip empresa={e} className="text-[12px]" /> : "Hoy"}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {areasDiarias.map((a) => (
                        <tr key={a.id} className="border-b border-line-2 last:border-0">
                          <td className="px-5 py-2.5">
                            <Link href={`/areas/${a.slug}`} className="inline-flex items-center gap-2 font-medium text-ink hover:text-brand">
                              <AreaIcon icono={a.icono} className="h-4 w-4 text-brand" /> {a.nombre}
                            </Link>
                          </td>
                          {empresas.map((e) => {
                            const n = hoyPorArea.get(`${a.id}|${e.id}`) ?? 0;
                            return (
                              <td key={e.id} className="px-3 py-2.5">
                                {n ? (
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-ok">
                                    <span className="h-2 w-2 rounded-full bg-ok" /> {n} {n === 1 ? "registro" : "registros"}
                                  </span>
                                ) : (
                                  <span className="text-muted">Sin registros</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
              )}
            </>
          )}
        </>
      ) : diaria ? (
        <>
          {/* Ventas y Marketing: registran cuando quieren; aquí ven lo que llevan hoy */}
          <SectionTitle icon={<ClipboardCheck className="h-4 w-4" />}>Tus registros de hoy</SectionTitle>
          <Card className="divide-y divide-line-2">
            {empresas.map((e) => {
              const n = registrosHoy.get(e.id) ?? 0;
              return (
                <div key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                  <EmpresaChip empresa={e} className="min-w-[190px]" />
                  <span className={cx("text-[14px]", n ? "font-semibold text-ok" : "text-muted")}>
                    {n ? `${n} ${n === 1 ? "registro" : "registros"}` : "Sin registros"}
                  </span>
                  <Link
                    prefetch={false} // /ir cambia el negocio: solo con un clic
                    href={`/ir?empresa=${e.slug}&to=${encodeURIComponent(rutaTarea ?? "/registrar")}`}
                    className="ml-auto inline-flex items-center gap-1 text-[14px] font-semibold text-brand hover:underline"
                  >
                    {tarea ? tarea.nombre : "Registrar"} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </Card>
        </>
      ) : (
        <>
          {/* Áreas: solo el estado de su propio reporte, con acceso directo */}
          <SectionTitle icon={<ClipboardCheck className="h-4 w-4" />}>Tu reporte de {periodoLabel(anio, mes)}</SectionTitle>
          <Card className="divide-y divide-line-2">
            {celdas.map((c) => {
              const editable = !c.estado || c.estado === "borrador" || c.estado === "observado";
              return (
                <div key={`${c.e.id}-${c.a.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                  <EmpresaChip empresa={c.e} className="min-w-[190px]" />
                  <EstadoBadge estado={c.estado} />
                  {c.estado === "observado" && c.observacion && (
                    <span className="min-w-0 flex-1 basis-full text-[13px] text-bad sm:basis-auto">Observación: {c.observacion}</span>
                  )}
                  <Link
                    prefetch={false} // /ir cambia el negocio: solo con un clic
                    href={`/ir?empresa=${c.e.slug}&to=${encodeURIComponent(`/registrar?${qs}`)}`}
                    className="ml-auto inline-flex items-center gap-1 text-[14px] font-semibold text-brand hover:underline"
                  >
                    {editable ? "Registrar" : "Ver"} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </Card>
        </>
      )}

      {/* Destacados (Gerencia / Administración) */}
      {veTodo(u) && (
        <>
          {variosMeses ? (
            <div>
              <SectionTitle icon={<Gauge className="h-4 w-4" />}>Indicadores clave · {etiquetaPeriodo}</SectionTitle>
              <div className="space-y-4">
                {empresas.map((e) => (
                  <Card key={e.id}>
                    {empresas.length > 1 && (
                      <div className="border-b border-line-2 px-5 py-3">
                        <EmpresaChip empresa={e} />
                      </div>
                    )}
                    <TablaMeses
                      cat={cat}
                      ds={ds}
                      empresa={e}
                      inds={DESTACADOS.map((c) => cat.indicadores.find((i) => i.codigo === c)!).filter(Boolean)}
                      periodos={periodosVista}
                      conArea
                    />
                  </Card>
                ))}
              </div>
            </div>
          ) : periodosVista.map((p) => {
            const qsPeriodo = qsDetalle(p.anio, p.mes);
            return (
              <div key={`destacados-${p.mes}`} className="mt-9">
                <SectionTitle icon={<Gauge className="h-4 w-4" />}>Indicadores clave · {periodoLabel(p.anio, p.mes)}</SectionTitle>
                {global ? (
                  <Destacadosglobal cat={cat} ds={ds} empresas={empresas} anio={p.anio} mes={p.mes} />
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {resultadosEmpresa(
                      cat,
                      ds,
                      empresas[0],
                      DESTACADOS.map((c) => cat.indicadores.find((i) => i.codigo === c)!).filter(Boolean),
                      p.anio,
                      p.mes,
                    ).map((x, i) => {
                      const area = cat.areas.find((a) => a.id === x.indicador.area_id)!;
                      const r = x.resultado;
                      const extra = r.extras.find((q) => q.unidad === "porcentaje");
                      return (
                        <Cifra
                          key={x.indicador.id}
                          principal={i === 0}
                          className={i === 0 ? "sm:col-span-2" : undefined}
                          href={`/areas/${area.slug}?${qsPeriodo}`}
                          nombre={x.indicador.nombre}
                          nota={area.nombre}
                          icono={<AreaIcon icono={area.icono} className="h-[18px] w-[18px]" />}
                          valor={textoPrincipal(r)}
                          sinDato={r.principal === null}
                          cambio={r.principal === null ? null : { texto: textoCambio(r), favorable: r.favorable, variacion: r.variacion }}
                          extra={extra && extra.valor !== null ? `${fmtNumero(extra.valor, "porcentaje")} ${extra.label.replace("% ", "")}` : null}
                          meses={x.serie.slice(-6).map((s) => ({ mes: MESES_CORTOS[s.mes - 1], valor: s.valor, texto: s.valor === null ? "—" : fmtCompacto(s.valor, r.unidad) }))}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        {/* Áreas */}
        <div>
          <SectionTitle icon={<LayoutGrid className="h-4 w-4" />}>{veTodo(u) ? "Resultados por área" : "Mis indicadores"}</SectionTitle>
          <div className="space-y-4">
            {variosMeses && areas.map((a) => (
              <Card key={a.id}>
                <CardHeader
                  icon={<AreaIcon icono={a.icono} className="h-[18px] w-[18px]" />}
                  title={a.nombre}
                  right={
                    <Link href={`/areas/${a.slug}?${qsDetalle(anio, mes)}`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline">
                      Ver detalle <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  }
                />
                {empresas.map((e) => (
                  <div key={e.id}>
                    {empresas.length > 1 && <div className="border-t border-line-2 px-5 pt-3"><EmpresaChip empresa={e} className="text-[12px]" /></div>}
                    <TablaMeses cat={cat} ds={ds} empresa={e} inds={cat.indicadores.filter((i) => i.area_id === a.id)} periodos={periodosVista} />
                  </div>
                ))}
              </Card>
            ))}
            {!variosMeses && periodosVista.map((p) => {
              const qsPeriodo = qsDetalle(p.anio, p.mes);
              const celdasPeriodo = celdasDeMes(p.mes);
              return (
                <section key={`areas-${p.mes}`} className="space-y-4">
                  {areas.map((a) => {
                    const inds = cat.indicadores.filter((i) => i.area_id === a.id);
                    if (!veTodo(u) && empresas.length === 1 && inds.length > 0)
                      return (
                        <div key={a.id}>
                          <div className="mb-3 flex items-center gap-2.5">
                            <span className="grid size-8 place-items-center rounded-lg bg-brand text-white">
                              <AreaIcon icono={a.icono} className="h-4 w-4" />
                            </span>
                            <h3 className="flex-1 text-[16px] font-bold text-ink">{a.nombre}</h3>
                            <Link href={`/areas/${a.slug}?${qsPeriodo}`} className="inline-flex items-center gap-1 text-[14px] font-semibold text-brand hover:underline">
                              Ver detalle <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {resultadosEmpresa(cat, ds, empresas[0], inds, p.anio, p.mes, 1).map(({ indicador, resultado: r }, i) => (
                              <Cifra
                                key={indicador.id}
                                principal={i === 0}
                                className={i === 0 && inds.length % 2 === 1 ? "sm:col-span-2" : undefined}
                                nombre={indicador.nombre}
                                valor={textoPrincipal(r)}
                                sinDato={r.principal === null}
                                cambio={r.principal === null ? null : { texto: textoCambio(r), favorable: r.favorable, variacion: r.variacion }}
                                semaforo={r.semaforo}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    return (
                      <Card key={a.id}>
                        <CardHeader
                          icon={<AreaIcon icono={a.icono} className="h-[18px] w-[18px]" />}
                          title={a.nombre}
                          right={
                            <Link href={`/areas/${a.slug}?${qsPeriodo}`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline">
                              Ver detalle <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          }
                        />
                        <div className="overflow-x-auto">
                          <table className="w-full sm:min-w-[560px] text-[14px]">
                            <thead>
                              <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
                                <th className="px-5 py-2.5 font-semibold">Indicador</th>
                                {empresas.map((e) => (
                                  <th key={e.id} className="px-3 py-2.5 font-semibold">
                                    {global ? <EmpresaChip empresa={e} className="text-[13px]" /> : <span className="inline-block w-[104px] text-right">Resultado</span>}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {inds.map((ind) => (
                                <tr key={ind.id} className="border-t border-line-2 transition-colors hover:bg-tint">
                                  <td className="px-5 py-3 font-medium text-ink">{ind.nombre}</td>
                                  {empresas.map((e) => {
                                    const r = resultadosEmpresa(cat, ds, e, [ind], p.anio, p.mes, 1)[0].resultado;
                                    return (
                                      <td key={e.id} className="px-3 py-2.5">
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                          <span className={cx("w-[104px] text-right text-[16px] font-bold tabular", r.principal === null ? "text-[14px] font-medium text-muted" : "text-ink")}>{textoPrincipal(r)}</span>
                                          {r.principal !== null && <Tendencia texto={textoCambio(r)} favorable={r.favorable} cambio={r.variacion} />}
                                          <SemaforoBadge s={r.semaforo} punto />
                                        </div>
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                              {veTodo(u) && !esDiaria(a) && (
                                <tr className="border-t border-line-2 bg-tint">
                                  <td className="px-5 py-2 text-[12px] text-muted">Estado del reporte</td>
                                  {empresas.map((e) => {
                                    const c = celdasPeriodo.find((x) => x.e.id === e.id && x.a.id === a.id);
                                    return (
                                      <td key={e.id} className="px-3 py-2">
                                        <EstadoBadge estado={c?.estado ?? null} />
                                      </td>
                                    );
                                  })}
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </Card>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </div>

        {/* Alertas */}
        <div>
          <SectionTitle
            icon={<AlertTriangle className="h-4 w-4" />}
            right={
              <BotonVerAvisos className="text-[13px] font-semibold text-brand hover:underline">Ver avisos</BotonVerAvisos>
            }
          >
            Alertas
          </SectionTitle>
          <Card className="divide-y divide-line-2">
            {alertas.length === 0 && <p className="px-5 py-8 text-center text-[13px] text-muted">Sin alertas</p>}
            {alertas.slice(0, 9).map((al, i) => (
              <Link key={i} href={al.href} className="flex gap-3 px-4 py-3 transition hover:bg-tint">
                <span
                  className={cx(
                    "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                    al.severidad === "alta" ? "bg-bad" : al.severidad === "media" ? "bg-warn" : "bg-faint",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-ink">{al.titulo}</p>
                  {al.detalle && <p className="line-clamp-2 text-[13px] text-ink-2">{al.detalle}</p>}
                  <p className="mt-0.5 text-[12px] text-muted">
                    {TIPO_ALERTA_LABEL[al.tipo]}{global ? ` · ${al.empresa.nombre}` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

function BandaEstado({ total, validados, porValidar, observados }: { total: number; validados: number; porValidar: number; observados: number }) {
  const sinEnviar = Math.max(0, total - validados - porValidar - observados);
  const partes = [
    { label: "Validados", n: validados, cls: "bg-ok" },
    { label: "En revisión", n: porValidar, cls: "bg-warn" },
    { label: "Observados", n: observados, cls: "bg-bad" },
    { label: "Sin enviar", n: sinEnviar, cls: "bg-line" },
  ];
  const enviados = total - sinEnviar;
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-[16px] text-ink-2">
          <span className="text-[28px] font-bold tracking-[-0.02em] tabular text-ink">{enviados}</span>
          <span className="text-[18px] font-semibold tabular text-muted"> / {total}</span>
          <span className="ml-2">reportes enviados</span>
        </p>
        <p className="text-[13px] text-muted">{total ? Math.round((validados / total) * 100) : 0} % validado</p>
      </div>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-line-2" role="img" aria-label={partes.map((p) => `${p.label}: ${p.n}`).join(", ")}>
        {partes.map((p) => p.n > 0 && <span key={p.label} className={cx("h-full border-r-2 border-white last:border-r-0", p.cls)} style={{ width: `${(p.n / Math.max(total, 1)) * 100}%` }} />)}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:divide-x sm:divide-line-2">
        {partes.map((p) => (
          <div key={p.label} className="sm:px-4 sm:first:pl-0">
            <dt className="flex items-center gap-2 text-[13px] text-ink-2">
              <span className={cx("h-2.5 w-2.5 rounded-full", p.cls)} /> {p.label}
            </dt>
            <dd className="mt-0.5 text-[22px] font-semibold tabular text-ink">{p.n}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Destacadosglobal({
  cat,
  ds,
  empresas,
  anio,
  mes,
}: {
  cat: Awaited<ReturnType<typeof obtenerCatalogo>>;
  ds: Awaited<ReturnType<typeof obtenerDataset>>;
  empresas: Empresa[];
  anio: number;
  mes: number;
}) {
  const inds = DESTACADOS.map((c) => cat.indicadores.find((i) => i.codigo === c)!).filter(Boolean);
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-[14px]">
          <thead>
            <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
              <th className="px-5 py-3 font-semibold">Indicador</th>
              {empresas.map((e) => (
                <th key={e.id} className="px-4 py-3 font-semibold">
                  <EmpresaChip empresa={e} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {inds.map((ind) => (
              <tr key={ind.id} className="border-b border-line-2 last:border-0">
                <td className="px-5 py-3">
                  <p className="font-semibold text-ink">{ind.nombre}</p>
                  <p className="text-[12px] text-muted">{cat.areas.find((a) => a.id === ind.area_id)?.nombre}</p>
                </td>
                {empresas.map((e) => {
                  const x = resultadosEmpresa(cat, ds, e, [ind], anio, mes, 6)[0];
                  const r = x.resultado;
                  const extra = r.extras.find((q) => q.unidad === "porcentaje");
                  return (
                    <td key={e.id} className="px-4 py-3 align-top">
                      <p className={cx("text-[18px] font-bold tabular", r.principal === null ? "text-[16px] font-semibold text-muted" : "text-ink")}>
                        {textoPrincipal(r)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {r.principal !== null && <Tendencia texto={textoCambio(r)} favorable={r.favorable} cambio={r.variacion} />}
                        {extra && extra.valor !== null && (
                          <span className="text-[12px] text-muted">
                            {fmtNumero(extra.valor, "porcentaje")} {extra.label.replace("% ", "")}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[12px] text-muted">
                        {x.serie
                          .slice(-4, -1)
                          .map((s) => `${MESES_CORTOS[s.mes - 1]}: ${s.valor === null ? "—" : fmtNumero(s.valor, r.unidad)}`)
                          .join(" · ")}
                      </p>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
