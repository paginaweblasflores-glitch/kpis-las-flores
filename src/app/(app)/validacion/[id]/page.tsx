import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo, obtenerDataset, resultadosEmpresa } from "@/lib/data";
import { fmtFecha, fmtNumero, periodoLabel } from "@/lib/format";
import { puedeValidar, veValidacion } from "@/lib/permisos";
import { db } from "@/lib/supabase";
import { textoCambio, textoPrincipal } from "@/components/kpi-card";
import { Card, EmpresaChip, EstadoBadge, PageHeader, SemaforoBadge, Tendencia, cx } from "@/components/ui";
import { PanelDecision } from "./panel-decision";
import { EvidenciaEnlaces, partirEvidencia } from "@/components/evidencia";

export const metadata = { title: "Detalle de validación" };

export default async function DetalleValidacion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requerirUsuario();
  if (!veValidacion(u)) redirect("/");
  const [cat, ds] = await Promise.all([obtenerCatalogo(), obtenerDataset()]);
  const reg = ds.registros.find((r) => r.id === id);
  if (!reg) notFound();

  const area = cat.areas.find((a) => a.id === reg.area_id);
  const empresa = cat.empresas.find((e) => e.id === reg.empresa_id);
  if (!area || !empresa) notFound(); // de otro negocio
  const inds = cat.indicadores.filter((i) => i.area_id === area.id);
  const resultados = resultadosEmpresa(cat, ds, empresa, inds, reg.anio, reg.mes, 1);

  const { data: hist } = await db()
    .from("auditoria")
    .select("*, usuarios(nombre)")
    .eq("registro_id", reg.id)
    .order("creado_en", { ascending: false })
    .limit(30);

  return (
    <div className="mx-auto max-w-[1180px]">
      <Link href="/validacion" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Volver a validación
      </Link>
      <PageHeader title={`${area.nombre} · ${periodoLabel(reg.anio, reg.mes)}`} subtitle={<EmpresaChip empresa={empresa} />} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {resultados.map(({ indicador: ind, resultado: r }) => {
            const val = ds.valPorClave.get(`${reg.id}|${ind.id}`);
            return (
              <Card key={ind.id}>
                <div className="flex flex-wrap items-start gap-3 border-b border-line-2 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[15px] font-bold text-ink">{ind.nombre}</h2>
                  </div>
                  <SemaforoBadge s={r.semaforo} />
                </div>
                <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_220px]">
                  <dl className="space-y-1.5 text-[13px]">
                    {ind.campos.map((c) => {
                      const v = val?.valores?.[c.key];
                      return (
                        <div key={c.key} className="flex justify-between gap-3 border-b border-dashed border-line-2 pb-1.5">
                          <dt className="text-ink-2">
                            {c.grupo ? `${c.grupo} · ` : ""}
                            {c.label}
                          </dt>
                          <dd className={cx("font-semibold tabular", v === null || v === undefined ? "text-muted" : "text-ink")}>
                            {v === null || v === undefined ? (c.opcional ? "No aplica" : "Pendiente") : fmtNumero(v, c.unidad)}
                          </dd>
                        </div>
                      );
                    })}
                    <div className="pt-1.5 text-[12.5px]">
                      <p className="text-ink-2">Evidencia</p>
                      {partirEvidencia(val?.evidencia).length ? (
                        <EvidenciaEnlaces texto={val?.evidencia} className="mt-0.5" />
                      ) : (
                        <span className="font-semibold text-bad">Sin evidencia</span>
                      )}
                    </div>
                    {val?.nota && <p className="text-[12.5px] text-ink-2">Comentario: {val.nota}</p>}
                  </dl>
                  <div className="rounded-xl bg-tint p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Resultado</p>
                    <p className={cx("mt-1 text-[20px] font-bold tabular", r.principal === null ? "text-[16px] text-muted" : "text-ink")}>{textoPrincipal(r)}</p>
                    {r.detalle && <p className="text-[12px] text-muted">{r.detalle}</p>}
                    {r.principal !== null && (
                      <div className="mt-1.5">
                        <Tendencia texto={textoCambio(r)} favorable={r.favorable} cambio={r.variacion} />
                        <span className="ml-1.5 text-[11.5px] text-muted">vs. {fmtNumero(r.anterior, r.unidad)}</span>
                      </div>
                    )}
                    {r.extras.map((x) => (
                      <p key={x.label} className="mt-1 text-[12px] text-ink-2">
                        {x.label}: <span className="font-semibold text-ink">{x.texto ?? fmtNumero(x.valor, x.unidad === "posicion" ? "posicion" : x.unidad)}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-ink-2">Estado</dt>
                <dd>
                  <EstadoBadge estado={reg.estado} />
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Responsable</dt>
                <dd className="text-right font-semibold text-ink">{reg.responsable ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-2">Fecha de envío</dt>
                <dd className="font-semibold text-ink">{fmtFecha(reg.fecha_envio, true)}</dd>
              </div>
              {reg.validado_en && (
                <div className="flex justify-between">
                  <dt className="text-ink-2">Validado</dt>
                  <dd className="font-semibold text-ink">{fmtFecha(reg.validado_en, true)}</dd>
                </div>
              )}
            </dl>
            {reg.observacion && (
              <p className="mt-3 rounded-lg bg-bad-50 p-3 text-[12.5px] text-bad">
                <span className="font-semibold">Observación: </span>
                {reg.observacion}
              </p>
            )}
            {puedeValidar(u) && <PanelDecision registroId={reg.id} estado={reg.estado} />}
          </Card>

          <Card>
            <h3 className="border-b border-line-2 px-5 py-3 text-[14px] font-bold text-ink">Historial</h3>
            <ul className="divide-y divide-line-2">
              {(hist ?? []).map((h) => (
                <li key={h.id} className="px-5 py-2.5 text-[12.5px]">
                  <p className="text-ink">
                    <span className="font-semibold capitalize">{String(h.accion).replace("_", " ")}</span> · {h.usuarios?.nombre ?? "—"}
                  </p>
                  <p className="text-muted">{fmtFecha(h.creado_en, true)}</p>
                  {h.detalle?.motivo && <p className="text-ink-2">«{h.detalle.motivo}»</p>}
                  {Array.isArray(h.detalle?.cambios) && h.detalle.cambios.length > 0 && (
                    <p className="text-muted">{h.detalle.cambios.length} dato(s) modificados</p>
                  )}
                </li>
              ))}
              {(hist ?? []).length === 0 && <li className="px-5 py-4 text-[12.5px] text-muted">Sin movimientos.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
