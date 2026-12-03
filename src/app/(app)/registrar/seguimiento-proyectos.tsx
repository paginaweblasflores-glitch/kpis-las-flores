import Link from "next/link";
import { BarChart3, BriefcaseBusiness, CalendarRange, ChevronDown, ExternalLink, Link2, ListChecks, Save, Trash2 } from "lucide-react";
import { Card, CardHeader, Vacio, btn, btnSm, inputCls, labelCls } from "@/components/ui";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { db } from "@/lib/supabase";
import { veTodo } from "@/lib/permisos";
import { actualizarAvance, borrarActividad, borrarProyecto, crearActividad, crearProyecto, guardarEnlace } from "./proyectos-actions";
import { BotonEnviar, FormBorrar, SelectorProyecto } from "./proyectos-botones";

interface Proyecto {
  id: string;
  nombre: string;
  responsable: string;
  fecha_inicio: string;
  fecha_fin: string;
  /** Sistema publicado (columna de database/18) */
  enlace?: string | null;
  /** Negocio (columna de database/19); sin negocio es de toda la corporación */
  empresa_id?: number | null;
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
  /** Proyecto que se acaba de tocar: queda abierto */
  proyecto?: string;
}

/** Cronograma de proyectos de Sistemas: lo edita Sistemas en Registrar, al lado de sus indicadores (children); Gerencia y Administración lo ven en Indicadores. */
export async function SeguimientoProyectos({ editable = false, feedback = {}, children }: { editable?: boolean; feedback?: SearchParams; children?: React.ReactNode }) {
  const usuario = await requerirUsuario();
  if (usuario.rol !== "sistemas" && !veTodo(usuario)) return <>{children}</>;
  if (usuario.rol !== "sistemas") editable = false;
  const [proyectosResult, actividadesResult, cat, sel] = await Promise.all([
    db().from("proyectos").select("*").order("fecha_inicio", { ascending: false }),
    db()
      .from("proyecto_actividades")
      .select("id, proyecto_id, nombre, responsable, fecha_inicio, fecha_fin, avance")
      .order("fecha_inicio"),
    obtenerCatalogo(),
    empresaSeleccionada(),
  ]);
  const empresa = cat.empresas.find((x) => x.slug === sel);

  const errorCarga = proyectosResult.error ?? actividadesResult.error;
  if (errorCarga) {
    const faltaMigracion = errorCarga.code === "42P01" || errorCarga.code === "PGRST205";
    return (
      <div className="mx-auto max-w-[1280px]">
        {children && <div className="mb-8">{children}</div>}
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

  // Los del negocio elegido y los de toda la corporación
  const proyectos = ((proyectosResult.data ?? []) as Proyecto[]).filter((x) => !empresa || !x.empresa_id || x.empresa_id === empresa.id);
  const actividades = (actividadesResult.data ?? []) as Actividad[];
  const abierto = proyectos.find((x) => x.id === feedback.proyecto)?.id;
  const aviso =
    feedback.guardado && (feedback.guardado === "proyecto" ? "Proyecto guardado." : feedback.guardado === "actividad" ? "Etapa agregada." : feedback.guardado === "borrado" ? "Borrado." : feedback.guardado === "enlace" ? "Enlace guardado." : "Avance actualizado.");

  const encabezado = (
    <>
      <div id="proyectos" className="mb-4 flex scroll-mt-6 flex-wrap items-center justify-between gap-3">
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
      {aviso && !abierto && (
        <p role="status" className="mb-5 rounded-xl border border-ok/20 bg-ok-50 px-4 py-3 text-[13.5px] text-ok">
          {aviso}
        </p>
      )}
    </>
  );

  return (
    <div>
      {editable ? (
        <div className="mb-8 grid grid-cols-1 items-start gap-x-5 gap-y-8 xl:grid-cols-2">
          {children}
          <div>
          {encabezado}
          <div className="space-y-5">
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
              <Campo label="Negocio" id="proyecto-negocio">
                <select id="proyecto-negocio" name="empresa_id" defaultValue={empresa?.id ?? ""} className={inputCls}>
                  <option value="">Toda la corporación</option>
                  {cat.empresas.map((x) => (
                    <option key={x.id} value={x.id}>{x.nombre}</option>
                  ))}
                </select>
              </Campo>
              <div>
                <Campo label="Enlace del sistema (opcional)" id="proyecto-enlace">
                  <input id="proyecto-enlace" name="enlace" type="url" maxLength={300} pattern="https://.*" className={inputCls} placeholder="https://…" />
                </Campo>
              </div>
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
          </div>
        </div>
      ) : (
        <>
          {children && <div className="mb-8">{children}</div>}
          {encabezado}
        </>
      )}

      <section>
        <div className="mb-3 flex items-center gap-2 text-brand">
          <BarChart3 className="h-5 w-5" />
          <h2 className="text-[17px] font-semibold text-ink">Avance</h2>
        </div>
        {proyectos.length === 0 ? (
          <Card><Vacio titulo={`Aún no hay proyectos${empresa ? ` de ${empresa.nombre}` : ""}`} texto="El cronograma aparecerá aquí." /></Card>
        ) : (
          <div className="space-y-5">
            {proyectos.map((proyecto) => (
              <AvanceProyecto
                key={proyecto.id}
                proyecto={proyecto}
                actividades={actividades.filter((actividad) => actividad.proyecto_id === proyecto.id)}
                editable={editable}
                abierto={proyecto.id === abierto}
                aviso={proyecto.id === abierto ? aviso : undefined}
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

function AvanceProyecto({ proyecto, actividades, editable, abierto, aviso }: { proyecto: Proyecto; actividades: Actividad[]; editable: boolean; abierto: boolean; aviso?: string }) {
  // Todas las etapas valen lo mismo: 100 % entre la cantidad de etapas
  const total = actividades.length ? Math.round(actividades.reduce((s, a) => s + a.avance, 0) / actividades.length) : 0;

  return (
    <Card className="overflow-hidden">
      <details id={`proyecto-${proyecto.id}`} open={abierto} className="group scroll-mt-6">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 hover:bg-tint [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" aria-hidden />
        <span className="min-w-[180px] flex-1">
          <span className="block text-[16px] font-semibold text-ink">{proyecto.nombre}</span>
          <span className="block text-[12.5px] text-muted">{proyecto.responsable} · {fechaCorta(proyecto.fecha_inicio)} – {fechaCorta(proyecto.fecha_fin)}</span>
          {proyecto.enlace && (
            <a href={proyecto.enlace} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand hover:underline">
              Abrir proyecto <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </span>
        <span className="block h-2 w-[200px] overflow-hidden rounded-full bg-line-2" role="img" aria-label={`Avance: ${total} %`}>
          <span className="block h-full rounded-full bg-brand" style={{ width: `${total}%` }} />
        </span>
        <span className="w-[64px] text-right text-[20px] font-bold tabular text-ink">{total} %</span>
      </summary>
      <div className="border-t border-line-2">
      {aviso && <p role="status" className="bg-ok-50 px-5 py-2.5 text-[13.5px] text-ok">{aviso}</p>}
      {actividades.length === 0 ? (
        <Vacio titulo="Sin etapas" />
      ) : (
        <div>
          <ul className="divide-y divide-line-2">
            {actividades.map((actividad) => (
                <li key={actividad.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                  <div className="min-w-[180px] flex-1">
                    <p className="text-[13.5px] font-semibold text-ink">{actividad.nombre}</p>
                    <p className="text-[12px] text-muted">{actividad.responsable} · {fechaCorta(actividad.fecha_inicio)} – {fechaCorta(actividad.fecha_fin)}</p>
                  </div>
                  <div>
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
                </li>
            ))}
          </ul>
        </div>
      )}
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-2 px-5 py-2.5">
          <form action={guardarEnlace} className="flex min-w-[260px] flex-1 items-center gap-1.5">
            <input type="hidden" name="proyecto_id" value={proyecto.id} />
            <Link2 className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            <input
              aria-label={`Enlace de ${proyecto.nombre}`}
              name="enlace"
              type="url"
              maxLength={300}
              pattern="https://.*"
              defaultValue={proyecto.enlace ?? ""}
              placeholder="Enlace del sistema (https://…)"
              className="h-9 min-w-0 flex-1 rounded-lg border border-field-line bg-field px-2.5 text-[13px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            <BotonEnviar label={`Guardar enlace de ${proyecto.nombre}`} enviando="…" className={`${btnSm.secondary} h-9 w-9 p-0`}>
              <Save className="h-4 w-4" />
            </BotonEnviar>
          </form>
          <FormBorrar action={borrarProyecto} campo="proyecto_id" valor={proyecto.id} pregunta={`¿Borrar «${proyecto.nombre}» y sus etapas?`}>
            <BotonEnviar enviando="Borrando…" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-muted hover:bg-line-2 hover:text-bad">
              <Trash2 className="h-4 w-4" /> Borrar proyecto
            </BotonEnviar>
          </FormBorrar>
        </div>
      )}
      </div>
      </details>
    </Card>
  );
}

function fechaCorta(fecha: string) {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}
