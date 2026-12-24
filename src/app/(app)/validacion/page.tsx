import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { requerirUsuario } from "@/lib/auth";
import { catalogoCompleto } from "@/lib/catalogo";
import { nombresUsuarios } from "@/lib/data";
import { esDiaria, paraEmpresa } from "@/lib/diario";
import { fmtFecha } from "@/lib/format";
import { param, type SearchParams } from "@/lib/periodo";
import { resumenRegistro } from "@/lib/resumen-registro";
import { VISTA, alcanceRevision, filtroAlcance, type MovimientoRevision } from "@/lib/revision";
import { db } from "@/lib/supabase";
import type { EstadoRevision } from "@/lib/types";
import { EvidenciaEnlaces, firmarEvidencias } from "@/components/evidencia";
import { Card, PageHeader, Vacio, cx } from "@/components/ui";
import { BandejaRevision, type GrupoRevision } from "./bandeja-revision";
import { CierresMensuales } from "./cierres-mensuales";

export const metadata = { title: "Validación" };

const FILTROS: { key: EstadoRevision; label: string; vacio: string }[] = [
  { key: "pendiente", label: "Por validar", vacio: "No hay registros por validar" },
  { key: "observado", label: "Observados", vacio: "No hay registros observados" },
  { key: "validado", label: "Validados", vacio: "Aún no hay registros validados" },
];
const MAXIMO = 200;
const fechaTexto = (f: string) => f.split("-").reverse().join("/");

/** Lo que registran las áreas cada día: Administración lo acepta u observa. Gerencia revisa lo de Administración. */
export default async function ValidacionPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const u = await requerirUsuario();
  const alcance = await alcanceRevision(u);
  if (!alcance.length) redirect("/");
  const filtro = FILTROS.find((f) => f.key === param(sp, "ver")) ?? FILTROS[0];
  const enAlcance = filtroAlcance(alcance);
  const contar = (e: EstadoRevision) => db().from(VISTA).select("id", { count: "exact", head: true }).or(enAlcance).eq("revision", e);

  const [cat, nombres, lista, ...conteos] = await Promise.all([
    catalogoCompleto(),
    nombresUsuarios(),
    db().from(VISTA).select("*").or(enAlcance).eq("revision", filtro.key).order("fecha", { ascending: false }).order("creado_en", { ascending: false }).limit(MAXIMO),
    ...FILTROS.map((f) => contar(f.key)),
  ]);
  const movs = (lista.data ?? []) as MovimientoRevision[];
  const firmadas = await firmarEvidencias(movs.map((m) => m.evidencia));

  const grupos = alcance.flatMap(({ empresa: eId, areas }) =>
    areas.flatMap((aId): GrupoRevision[] => {
      const empresa = cat.empresas.find((e) => e.id === eId)!;
      const area = cat.areas.find((a) => a.id === aId)!;
      const filas = movs.flatMap((m) => {
        const ind = m.empresa_id === eId && m.area_id === aId ? cat.indicadores.find((i) => i.id === m.indicador_id) : undefined;
        if (!ind) return [];
        return {
          id: m.id,
          version: m.actualizado_en,
          fecha: fechaTexto(m.fecha) + (m.fecha_hasta && m.fecha_hasta !== m.fecha ? ` al ${fechaTexto(m.fecha_hasta)}` : ""),
          indicador: ind.nombre,
          dato: resumenRegistro(paraEmpresa(ind, eId), m),
          registro: `${nombres.get(m.creado_por ?? "") ?? area.nombre} · ${fmtFecha(m.actualizado_en, true)}`,
          motivo: m.motivo,
          revisado: m.revision === "pendiente" || !m.revisado_en ? null : `${nombres.get(m.revisado_por ?? "") ?? "Administración"} · ${fmtFecha(m.revisado_en, true)}`,
          evidencia: m.evidencia ? <EvidenciaEnlaces texto={m.evidencia} firmadas={firmadas} compacto className="flex flex-wrap gap-x-3 text-[13px]" /> : null,
        };
      });
      return filas.length ? [{ clave: `${eId}-${aId}`, area: area.nombre, icono: area.icono, empresa, filas }] : [];
    }),
  );
  const total = conteos[FILTROS.indexOf(filtro)].count ?? 0;

  return (
    <div className="w-full">
      <PageHeader title="Validación" subtitle={u.rol === "gerencia" ? "Registros de Administración" : "Registros de las áreas"} />
      {lista.error ? (
        <Card>
          <Vacio icon={<ShieldCheck className="h-5 w-5" />} titulo="La validación aún no está activada" texto="Falta ejecutar database/30_validacion_registros.sql en Supabase." />
        </Card>
      ) : (
        <>
          <nav aria-label="Estado de los registros" className="mb-4 flex flex-wrap gap-2">
            {FILTROS.map((f, i) => (
              <Link
                key={f.key}
                href={f.key === "pendiente" ? "/validacion" : `/validacion?ver=${f.key}`}
                aria-current={filtro.key === f.key ? "page" : undefined}
                className={cx(
                  "rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition",
                  filtro.key === f.key ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:bg-canvas",
                )}
              >
                {f.label} <span className="ml-1 tabular">{conteos[i].count ?? 0}</span>
              </Link>
            ))}
          </nav>
          {grupos.length ? (
            <BandejaRevision key={filtro.key} grupos={grupos} estado={filtro.key} />
          ) : (
            <Card>
              <Vacio icon={<ShieldCheck className="h-5 w-5" />} titulo={filtro.vacio} />
            </Card>
          )}
          {total > movs.length && <p className="mt-4 text-[13px] text-muted">Se muestran los {MAXIMO} más recientes de {total}.</p>}
        </>
      )}
      {cat.areas.some((a) => !esDiaria(a)) && (
        <div className="mt-9">
          <CierresMensuales sp={sp} />
        </div>
      )}
    </div>
  );
}
