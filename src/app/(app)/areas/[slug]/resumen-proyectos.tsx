import Link from "next/link";
import { BriefcaseBusiness, CalendarRange, ExternalLink } from "lucide-react";
import { Card, CardHeader, btnSm, cx } from "@/components/ui";
import { colorFase } from "@/lib/cronograma";
import { db } from "@/lib/supabase";

interface Proyecto {
  id: string;
  nombre: string;
  fecha_fin: string;
  enlace?: string | null;
  empresa_id?: number | null;
}

interface Etapa {
  proyecto_id: string;
  nombre: string;
  avance: number;
}

/** Resumen de hoy de los proyectos de Sistemas: los del negocio elegido y los de toda la corporación. */
export async function ResumenProyectos({ empresaId, hoy }: { empresaId?: number; hoy: string }) {
  const [p, e] = await Promise.all([
    db().from("proyectos").select("*").order("fecha_inicio", { ascending: false }),
    db().from("proyecto_actividades").select("proyecto_id, nombre, avance").order("fecha_inicio").order("creado_en"),
  ]);
  if (p.error || e.error) return null;
  const etapas = (e.data ?? []) as Etapa[];
  const proyectos = ((p.data ?? []) as Proyecto[])
    .filter((x) => !empresaId || !x.empresa_id || x.empresa_id === empresaId)
    .map((x) => {
      const suyas = etapas.filter((t) => t.proyecto_id === x.id);
      const avance = suyas.length ? Math.round(suyas.reduce((s, t) => s + t.avance, 0) / suyas.length) : 0;
      const fase = suyas.find((t) => t.avance < 100);
      return { ...x, avance, fase: fase?.nombre, terminado: suyas.length > 0 && !fase };
    });
  if (!proyectos.length) return null;
  const enCurso = proyectos.filter((x) => !x.terminado);

  const numero = (valor: number, texto: string, tono: string) => (
    <div className="px-5 py-4">
      <p className={cx("text-[30px] font-bold leading-none tabular", tono)}>{valor}</p>
      <p className="mt-1.5 text-[13px] text-muted">{texto}</p>
    </div>
  );

  return (
    <Card className="overflow-hidden break-inside-avoid">
      <CardHeader
        icon={<BriefcaseBusiness className="h-[18px] w-[18px]" />}
        title="Proyectos"
        subtitle="Estado de hoy de los sistemas del área."
        right={
          <Link href="/cronograma/sistemas" className={cx(btnSm.secondary, "no-print")}>
            <CalendarRange className="h-4 w-4" /> Ver cronograma
          </Link>
        }
      />
      <div className="grid grid-cols-3 divide-x divide-line-2 border-b border-line-2">
        {numero(proyectos.length, "en total", "text-ink")}
        {numero(proyectos.length - enCurso.length, proyectos.length - enCurso.length === 1 ? "terminado" : "terminados", "text-ok")}
        {numero(enCurso.length, "en curso", "text-brand")}
      </div>
      {enCurso.length > 0 ? (
        <ul className="divide-y divide-line-2">
          {enCurso.map((x) => {
            const atrasado = hoy > x.fecha_fin;
            return (
              <li key={x.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
                <div className="min-w-[200px] flex-1">
                  <p className="text-[14px] font-semibold text-ink">
                    {x.nombre}
                    {x.enlace && (
                      <a href={x.enlace} target="_blank" rel="noreferrer" aria-label={`Abrir ${x.nombre}`} className="ml-1.5 inline-flex align-middle text-brand hover:text-brand-600">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </p>
                  <p className={cx("text-[12.5px]", atrasado ? "text-bad" : "text-muted")}>
                    {x.fase ? (
                      <>
                        Fase: <span className="font-semibold" style={{ color: atrasado ? undefined : colorFase(x.fase) }}>{x.fase}</span>
                      </>
                    ) : (
                      "Sin fases"
                    )}
                    {atrasado && " · atrasado"}
                  </p>
                </div>
                <span className="block h-2 w-[160px] overflow-hidden rounded-full bg-line-2" role="img" aria-label={`Avance: ${x.avance} %`}>
                  <span className={cx("block h-full rounded-full", atrasado && "bg-bad")} style={{ width: `${x.avance}%`, background: atrasado ? undefined : colorFase(x.fase) }} />
                </span>
                <span className="w-[52px] text-right text-[15px] font-bold tabular text-ink">{x.avance} %</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-3.5 text-[13.5px] text-ok">Todos los proyectos están terminados.</p>
      )}
    </Card>
  );
}
