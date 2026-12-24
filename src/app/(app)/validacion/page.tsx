import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo, obtenerDataset } from "@/lib/data";
import { param, type SearchParams } from "@/lib/periodo";
import { fmtFecha, periodoLabel } from "@/lib/format";
import { veValidacion } from "@/lib/permisos";
import { AreaIcon } from "@/components/iconos";
import { Card, EmpresaChip, EstadoBadge, PageHeader, Vacio, cx } from "@/components/ui";
import type { EstadoRegistro } from "@/lib/types";
import { esDiaria } from "@/lib/diario";

export const metadata = { title: "Validación" };

const FILTROS: { key: EstadoRegistro | "todos"; label: string }[] = [
  { key: "enviado", label: "Por validar" },
  { key: "observado", label: "Observados" },
  { key: "validado", label: "Validados" },
  { key: "todos", label: "Todos" },
];

export default async function ValidacionPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const u = await requerirUsuario();
  if (!veValidacion(u)) redirect("/");
  const filtro = (param(sp, "estado") as EstadoRegistro | "todos") ?? "enviado";
  const [cat, empresaSel, ds] = await Promise.all([obtenerCatalogo(), empresaSeleccionada(), obtenerDataset()]);
  const empresa = cat.empresas.find((e) => e.slug === empresaSel);

  // Ventas y Marketing registran por día y no pasan por validación mensual
  const mensuales = ds.registros.filter((r) => {
    const a = cat.areas.find((x) => x.id === r.area_id);
    return a && !esDiaria(a) && cat.empresas.some((e) => e.id === r.empresa_id);
  });
  const registros = mensuales
    .filter((r) => (filtro === "todos" ? true : r.estado === filtro))
    .filter((r) => !empresa || r.empresa_id === empresa.id)
    .sort((a, b) => b.anio * 12 + b.mes - (a.anio * 12 + a.mes) || (b.fecha_envio ?? "").localeCompare(a.fecha_envio ?? ""))
    .slice(0, 300);

  const conteo = (e: EstadoRegistro) => mensuales.filter((r) => r.estado === e && (!empresa || r.empresa_id === empresa.id)).length;

  return (
    <div className="w-full">
      <PageHeader
        title="Validación de cierres"
        subtitle={u.rol === "administracion" ? undefined : "Solo lectura"}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.key}
            href={`/validacion?estado=${f.key}`}
            className={cx(
              "rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition",
              filtro === f.key ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:bg-canvas",
            )}
          >
            {f.label}
            {f.key !== "todos" && <span className="ml-1.5 tabular opacity-70">{conteo(f.key as EstadoRegistro)}</span>}
          </Link>
        ))}
      </div>

      <Card>
        {registros.length === 0 ? (
          <Vacio icon={<ShieldCheck className="h-5 w-5" />} titulo="Sin registros" />
        ) : (
          <ul className="divide-y divide-line-2">
            {registros.map((r) => {
              const a = cat.areas.find((x) => x.id === r.area_id)!;
              const e = cat.empresas.find((x) => x.id === r.empresa_id)!;
              return (
                <li key={r.id}>
                  <Link href={`/validacion/${r.id}`} className="flex flex-wrap items-center gap-4 px-5 py-3.5 transition hover:bg-tint">
                    <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand">
                      <AreaIcon icono={a.icono} className="h-4 w-4" />
                    </div>
                    <div className="min-w-[180px] flex-1">
                      <p className="text-[14px] font-semibold text-ink">
                        {a.nombre} · {periodoLabel(r.anio, r.mes)}
                      </p>
                      <p className="text-[12px] text-muted">
                        {r.responsable ?? "Sin responsable"} · enviado {fmtFecha(r.fecha_envio, true)}
                      </p>
                    </div>
                    <EmpresaChip empresa={e} className="text-[13px]" />
                    <EstadoBadge estado={r.estado} />
                    <ChevronRight className="h-4 w-4 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
