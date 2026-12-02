import Link from "next/link";
import { BarChart3, BriefcaseBusiness, CalendarRange, ListChecks, Save, Trash2 } from "lucide-react";
import { Card, CardHeader, Vacio, btn, btnSm, inputCls, labelCls } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { veTodo } from "@/lib/permisos";
import { actualizarAvance, borrarActividad, borrarProyecto, crearActividad, crearProyecto } from "./proyectos-actions";
import { BotonEnviar, FormBorrar, SelectorProyecto } from "./proyectos-botones";

interface Proyecto {
  id: string;
  nombre: string;
  responsable: string;
  fecha_inicio: string;
  fecha_fin: string;
}

interface Actividad {
  id: string;
  proyecto_id: string;
  nombre: string;
  responsable: string;
  fecha_inicio: string;
  fecha_fin: string;
  avance: number;
}

interface SearchParams {
  error?: string;
  guardado?: string;
}

/** Cronograma de proyectos de Sistemas: lo edita Sistemas en Registrar; Gerencia y Administración lo ven en Indicadores. */
export async function SeguimientoProyectos({ editable = false, feedback = {} }: { editable?: boolean; feedback?: SearchParams }) {
  const usuario = await requerirUsuario();
  if (usuario.rol !== "sistemas" && !veTodo(usuario)) return null;
  if (usuario.rol !== "sistemas") editable = false;
  const [proyectosResult, actividadesResult] = await Promise.all([
    db().from("proyectos").select("id, nombre, responsable, fecha_inicio, fecha_fin").order("creado_en", { ascending: false }),
    db()
      .from("proyecto_actividades")
      .select("id, proyecto_id, nombre, responsable, fecha_inicio, fecha_fin, avance")
      .order("fecha_inicio"),
  ]);

  const errorCarga = proyectosResult.error ?? actividadesResult.error;
  if (errorCarga) {
    const faltaMigracion = errorCarga.code === "42P01" || errorCarga.code === "PGRST205";
    return (
      <div className="mx-auto max-w-[1280px]">
        <h2 className="mb-4 text-[19px] font-bold tracking-[-0.01em] text-ink">Cronograma de proyectos</h2>
        <Card className="border-warn/30 bg-warn-50 p-5">
          <p className="text-[14px] font-semibold text-ink">
            {faltaMigracion ? "Falta instalar la base de datos del seguimiento de proyectos." : "No se pudieron cargar los proyectos."}
          </p>
          <p className="mt-1 text-[13px] text-ink-2">
            {faltaMigracion
              ? "En Supabase, ejecuta database/14_seguimiento_proyectos.sql. Luego actualiza esta página."
              : "Verifica la conexión y los permisos de la base de datos, y vuelve a intentar."}
          </p>
          <p className="mt-2 text-[11.5px] text-muted">Código de error: {errorCarga.code || "desconocido"}</p>
        </Card>
      </div>
    );
  }

  const proyectos = (proyectosResult.data ?? []) as Proyecto[];
  const actividades = (actividadesResult.data ?? []) as Actividad[];

  return (
    <div id="proyectos" className="scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[19px] font-bold tracking-[-0.01em] text-ink">Cronograma de proyectos</h2>
        <Link href="/cronograma/sistemas" className={btnSm.secondary}>
          <CalendarRange className="h-4 w-4" /> Ver diagrama de Gantt
        </Link>
      </div>

      {feedback.error && (
        <p role="alert" className="mb-5 rounded-xl border border-bad/20 bg-bad-50 px-4 py-3 text-[13.5px] text-bad">
          {feedback.error}
        </p>
      )}
      {feedback.guardado && (
        <p role="status" className="mb-5 rounded-xl border border-ok/20 bg-ok-50 px-4 py-3 text-[13.5px] text-ok">
          {feedback.guardado === "proyecto" ? "Proyecto guardado." : feedback.guardado === "actividad" ? "Etapa agregada." : feedback.guardado === "borrado" ? "Borrado." : "Avance actualizado."}
        </p>
      )}

      {editable ? (
        <div className="mb-8 grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader icon={<BriefcaseBusiness className="h-[18px] w-[18px]" />} title="Nuevo proyecto" />
            <form action={crearProyecto} className="grid gap-3 p-5 sm:grid-cols-2">
              <Campo label="Nombre del proyecto" id="proyecto-nombre">
                <input id="proyecto-nombre" name="nombre" required minLength={2} maxLength={120} className={inputCls} placeholder="Sistema KPIs" />
              </Campo>
              <Campo label="Responsable general" id="proyecto-responsable">
                <input id="proyecto-responsable" name="responsable" required minLength={2} maxLength={120} className={inputCls} placeholder="Analista de Sistemas" />
              </Campo>
              <Campo label="Inicio" id="proyecto-inicio">
                <input id="proyecto-inicio" name="fecha_inicio" type="date" required className={inputCls} />
              </Campo>
              <Campo label="Fin" id="proyecto-fin">
                <input id="proyecto-fin" name="fecha_fin" type="date" required className={inputCls} />
              </Campo>
              <p className="text-[12.5px] text-muted sm:col-span-2">Se crea con 5 etapas de 20 %: análisis de requerimientos, diseño, desarrollo, pruebas y despliegue.</p>
              <BotonEnviar className={`${btn.primary} sm:col-span-2`}>Guardar proyecto</BotonEnviar>
            </form>
          </Card>

          <Card>
            <CardHeader icon={<ListChecks className="h-[18px] w-[18px]" />} title="Agregar otra etapa" />
            {proyectos.length ? (
              <form action={crearActividad} className="grid gap-3 p-5 sm:grid-cols-2">
                <Campo label="Proyecto" id="actividad-proyecto">
                  <SelectorProyecto proyectos={proyectos} />
                </Campo>
                <Campo label="Nombre de la etapa" id="actividad-nombre">
                  <input id="actividad-nombre" name="nombre" required minLength={2} maxLength={160} className={inputCls} placeholder="Diseño de interfaz" />
                </Campo>
                <Campo label="Responsable" id="actividad-responsable">
                  <input id="actividad-responsable" name="responsable" required minLength={2} maxLength={120} className={inputCls} placeholder="Desarrollador" />
                </Campo>
                <div className="grid grid-cols-2 gap-3">
                  <Campo label="Inicio" id="actividad-inicio">
                    <input id="actividad-inicio" name="fecha_inicio" type="date" required className={inputCls} />
                  </Campo>
                  <Campo label="Fin" id="actividad-fin">
                    <input id="actividad-fin" name="fecha_fin" type="date" required className={inputCls} />
                  </Campo>
                </div>
                <BotonEnviar className={`${btn.secondary} sm:col-span-2`}>Agregar etapa</BotonEnviar>
              </form>
            ) : (
              <Vacio titulo="Primero registra un proyecto" texto="Luego podrás agregarle más etapas." />
            )}
          </Card>
        </div>
      ) : null}

      <section>
        <div className="mb-3 flex items-center gap-2 text-brand">
          <BarChart3 className="h-5 w-5" />
          <h2 className="text-[17px] font-semibold text-ink">Avance</h2>
        </div>
        {proyectos.length === 0 ? (
          <Card><Vacio titulo="Aún no hay proyectos" texto="El cronograma aparecerá aquí." /></Card>
        ) : (
          <div className="space-y-5">
            {proyectos.map((proyecto) => (
              <GanttProyecto
                key={proyecto.id}
                proyecto={proyecto}
                actividades={actividades.filter((actividad) => actividad.proyecto_id === proyecto.id)}
                editable={editable}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Campo({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      {children}
    </div>
  );
}

function GanttProyecto({ proyecto, actividades, editable }: { proyecto: Proyecto; actividades: Actividad[]; editable: boolean }) {
  const inicio = new Date(`${proyecto.fecha_inicio}T00:00:00.000Z`);
  const fin = new Date(`${proyecto.fecha_fin}T00:00:00.000Z`);
  const dias = Math.floor((fin.getTime() - inicio.getTime()) / 86400000) + 1;
  const meses = mesesEnRango(inicio, fin);
  // Todas las etapas valen lo mismo: 100 % entre la cantidad de etapas
  const total = actividades.length ? Math.round(actividades.reduce((s, a) => s + a.avance, 0) / actividades.length) : 0;

  return (
    <Card>
      <CardHeader
        icon={<BriefcaseBusiness className="h-[18px] w-[18px]" />}
        title={proyecto.nombre}
        subtitle={`${proyecto.responsable} · ${fechaCorta(proyecto.fecha_inicio)} – ${fechaCorta(proyecto.fecha_fin)}`}
        right={
          <span className="flex items-center gap-2">
            <span className="text-[20px] font-bold tabular text-ink">{total} %</span>
            {editable && (
              <FormBorrar action={borrarProyecto} campo="proyecto_id" valor={proyecto.id} pregunta={`¿Borrar «${proyecto.nombre}» y sus etapas?`}>
                <BotonEnviar label="Borrar proyecto" enviando="…" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-line-2 hover:text-bad">
                  <Trash2 className="h-4 w-4" />
                </BotonEnviar>
              </FormBorrar>
            )}
          </span>
        }
      />
      <div className="h-1.5 bg-line-2" role="img" aria-label={`${proyecto.nombre}: ${total} % de avance`}>
        <div className="h-full bg-brand" style={{ width: `${total}%` }} />
      </div>
      {actividades.length === 0 ? (
        <Vacio titulo="Sin etapas" />
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid items-end border-b border-line-2 bg-tint text-[11px] font-semibold uppercase tracking-wider text-muted" style={{ gridTemplateColumns: "230px minmax(0,1fr) 172px" }}>
              <div className="px-5 py-3">Etapa / responsable</div>
              <div className="overflow-hidden px-2">
                <div className="flex">
                  {meses.map((mes) => (
                    <div key={mes.clave} className="shrink-0 border-l border-line-2 px-2 py-3 normal-case tracking-normal" style={{ width: `${(mes.dias / dias) * 100}%` }}>
                      {mes.nombre}
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-3 py-3 text-right">Avance</div>
            </div>
            {actividades.map((actividad) => {
              const desde = new Date(`${actividad.fecha_inicio}T00:00:00.000Z`);
              const hasta = new Date(`${actividad.fecha_fin}T00:00:00.000Z`);
              const offset = Math.floor((desde.getTime() - inicio.getTime()) / 86400000);
              const duracion = Math.floor((hasta.getTime() - desde.getTime()) / 86400000) + 1;
              const left = (offset / dias) * 100;
              const width = (duracion / dias) * 100;
              return (
                <div key={actividad.id} className="grid min-h-[72px] items-center border-b border-line-2 last:border-0" style={{ gridTemplateColumns: "230px minmax(0,1fr) 172px" }}>
                  <div className="min-w-0 px-5 py-2">
                    <p className="truncate text-[13px] font-semibold text-ink" title={actividad.nombre}>{actividad.nombre}</p>
                    <p className="truncate text-[11.5px] text-muted">{actividad.responsable} · {fechaCorta(actividad.fecha_inicio)} – {fechaCorta(actividad.fecha_fin)}</p>
                  </div>
                  <div className="overflow-hidden px-2">
                    <div className="relative h-8 rounded-md bg-canvas">
                      <div className="absolute inset-0 flex" aria-hidden="true">
                        {meses.map((mes) => (
                          <div key={mes.clave} className="h-full shrink-0 border-l border-dashed border-line-2" style={{ width: `${(mes.dias / dias) * 100}%` }} />
                        ))}
                      </div>
                      <div
                        role="img"
                        aria-label={`${actividad.nombre}: ${actividad.avance}% completado`}
                        className="absolute top-1 h-6 overflow-hidden rounded bg-brand/20 ring-1 ring-inset ring-brand/20"
                        style={{ left: `${left}%`, width: `${width}%` }}
                        title={`${actividad.nombre} · ${actividad.avance}%`}
                      >
                        <div className="h-full bg-brand" style={{ width: `${actividad.avance}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="px-3 py-2">
                    {editable ? (
                      <div className="flex items-center justify-end gap-1">
                      <form action={actualizarAvance} className="flex items-center gap-1">
                        <input type="hidden" name="actividad_id" value={actividad.id} />
                        <input
                          aria-label={`Avance de ${actividad.nombre}`}
                          name="avance"
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          required
                          defaultValue={actividad.avance}
                          className="h-9 w-[62px] rounded-lg border border-field-line bg-field px-2 text-right text-[13px] font-semibold tabular text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                        />
                        <span className="text-[12px] text-muted">%</span>
                        <BotonEnviar label={`Guardar avance de ${actividad.nombre}`} enviando="…" className={`${btnSm.secondary} h-9 w-9 p-0`}>
                          <Save className="h-4 w-4" />
                        </BotonEnviar>
                      </form>
                      <FormBorrar action={borrarActividad} campo="actividad_id" valor={actividad.id} pregunta={`¿Borrar la etapa «${actividad.nombre}»?`}>
                        <BotonEnviar label={`Borrar ${actividad.nombre}`} enviando="…" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-line-2 hover:text-bad">
                          <Trash2 className="h-3.5 w-3.5" />
                        </BotonEnviar>
                      </FormBorrar>
                      </div>
                    ) : (
                      <p className="text-right text-[13px] font-semibold tabular text-ink">{actividad.avance}%</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {editable && <p className="px-5 py-2 text-right text-[11.5px] text-muted">Edita el porcentaje y presiona Enter para guardar.</p>}
        </div>
      )}
    </Card>
  );
}

function mesesEnRango(inicio: Date, fin: Date) {
  const meses: { clave: string; nombre: string; dias: number }[] = [];
  const cursor = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), 1));
  while (cursor <= fin) {
    const mesInicio = cursor.getTime();
    const mesFin = Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0);
    const desde = Math.max(mesInicio, inicio.getTime());
    const hasta = Math.min(mesFin, fin.getTime());
    const nombre = cursor.toLocaleDateString("es-PE", { month: "short", year: "numeric", timeZone: "UTC" });
    meses.push({
      clave: `${cursor.getUTCFullYear()}-${cursor.getUTCMonth()}`,
      nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1),
      dias: Math.floor((hasta - desde) / 86400000) + 1,
    });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return meses;
}

function fechaCorta(fecha: string) {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}
