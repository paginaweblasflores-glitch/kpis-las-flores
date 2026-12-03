"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, Circle, CircleDashed, FileText, ImageIcon, Link2, Lock, MessageSquareWarning, Plus, Save, Send, Upload, X } from "lucide-react";
import { calcular, camposFaltantes, type Lector } from "@/lib/kpi";
import { ACCEPT_CON_EXCEL, ACCEPT_EVIDENCIA, MAX_EVIDENCIAS, aceptaExcel, esArchivoEvidencia, esEvidenciaValida, esImagenEvidencia, nombreEvidencia, partirEvidencias, unirEvidencias } from "@/lib/evidencia";
import { NO_CALCULABLE, fmtNumero, fmtPct, fmtVariacion } from "@/lib/format";
import { EstadoBadge, Tendencia, btn, btnSm, cx, inputCls, labelCls } from "@/components/ui";
import { descartarEvidencia, guardarRegistro, subirEvidencia } from "./actions";
import { useVisorEvidencias } from "@/components/visor-imagenes";
import { ZonaCarga, abrirArchivo, reducirImagen } from "@/components/carga-evidencias";
import type { Campo, EstadoRegistro, Indicador, Valores } from "@/lib/types";

/** codigo → "anio-mes" → valores */
export type Historico = Record<string, Record<string, Valores>>;

interface BloqueForm {
  valores: Record<string, string>;
  /** Archivos cargados (PDF o imagen) y enlaces, en el orden en que se agregaron */
  evidencias: string[];
  nota: string;
}

type Avance = "completo" | "parcial" | "vacio";

const aTexto = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const aNumero = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

export function RegistroForm(props: {
  empresa: { id: number; nombre: string; color: string };
  areaId: number;
  anio: number;
  mes: number;
  indicadores: Indicador[];
  referencias: Indicador[];
  iniciales: Record<number, { valores: Valores; evidencia: string; nota: string }>;
  historico: Historico;
  responsableInicial: string;
  responsableDesignado: string;
  estado: EstadoRegistro | null;
  observacion: string | null;
  fechaEnvio: string | null;
  editable: boolean;
}) {
  const router = useRouter();
  const [pendiente, start] = useTransition();
  const visor = useVisorEvidencias();
  const [accion, setAccion] = useState<"guardar" | "enviar" | null>(null);
  const responsable = props.responsableInicial;
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [subiendo, setSubiendo] = useState<Record<number, boolean>>({});
  const [bloques, setBloques] = useState<Record<number, BloqueForm>>(() => {
    const o: Record<number, BloqueForm> = {};
    for (const ind of props.indicadores) {
      const ini = props.iniciales[ind.id];
      o[ind.id] = {
        valores: Object.fromEntries(ind.campos.map((c) => [c.key, aTexto(ini?.valores?.[c.key])])),
        evidencias: partirEvidencias(ini?.evidencia).filter((x) => esEvidenciaValida(x, props.areaId)),
        nota: ini?.nota ?? "",
      };
    }
    return o;
  });

  const valoresNum = useMemo(() => {
    const o: Record<number, Valores> = {};
    for (const ind of props.indicadores) {
      o[ind.id] = Object.fromEntries(ind.campos.map((c) => [c.key, aNumero(bloques[ind.id].valores[c.key] ?? "")]));
    }
    return o;
  }, [bloques, props.indicadores]);

  const porCodigo = useMemo(() => new Map([...props.indicadores, ...props.referencias].map((i) => [i.codigo, i])), [props.indicadores, props.referencias]);

  const leer: Lector = (codigo, anio, mes) => {
    const ind = props.indicadores.find((i) => i.codigo === codigo);
    if (ind && anio === props.anio && mes === props.mes) return { valores: valoresNum[ind.id], estado: "borrador" };
    const v = props.historico[codigo]?.[`${anio}-${mes}`];
    return v ? { valores: v, estado: "validado" } : null;
  };

  /** Avance de cada bloque: datos obligatorios + evidencia. */
  const avance = (ind: Indicador): { estado: Avance; faltan: number } => {
    const req = ind.campos.filter((c) => !c.opcional);
    const llenos = req.filter((c) => valoresNum[ind.id][c.key] !== null).length;
    const ev = bloques[ind.id].evidencias.some((x) => esEvidenciaValida(x.trim(), props.areaId)) ? 1 : 0;
    const total = req.length + 1;
    const hechos = llenos + ev;
    if (hechos === total) return { estado: "completo", faltan: 0 };
    if (hechos === 0) return { estado: "vacio", faltan: total };
    return { estado: "parcial", faltan: total - hechos };
  };
  const avances = props.indicadores.map(avance);
  const completos = avances.filter((a) => a.estado === "completo").length;

  const [errorEv, setErrorEv] = useState<Record<number, string | null>>({});
  const setEvidencias = (id: number, f: (l: string[]) => string[]) => {
    setMsg(null);
    setBloques((b) => ({ ...b, [id]: { ...b[id], evidencias: f(b[id].evidencias) } }));
  };

  /** Sube uno o varios archivos (PDF o imagen), uno por uno, y los agrega a la lista del bloque. */
  const cargarEvidencias = async (id: number, archivos: File[]) => {
    if (!archivos.length) return;
    setMsg(null);
    setErrorEv((e) => ({ ...e, [id]: null }));
    const libres = MAX_EVIDENCIAS - bloques[id].evidencias.length;
    if (archivos.length > libres) {
      setErrorEv((e) => ({ ...e, [id]: `Máximo ${MAX_EVIDENCIAS} evidencias por bloque.` }));
      archivos = archivos.slice(0, Math.max(0, libres));
    }
    setSubiendo((estado) => ({ ...estado, [id]: true }));
    try {
      for (const archivo of archivos) {
        const formData = new FormData();
        formData.set("areaId", String(props.areaId));
        formData.set("archivo", await reducirImagen(archivo));
        const resultado = await subirEvidencia(formData);
        if (!resultado.ok || !resultado.ruta) {
          setErrorEv((e) => ({ ...e, [id]: `${archivo.name}: ${resultado.error ?? "no se pudo cargar."}` }));
          continue;
        }
        const ruta = resultado.ruta;
        setEvidencias(id, (l) => [...l, ruta]);
      }
    } catch (error) {
      setErrorEv((e) => ({ ...e, [id]: error instanceof Error ? error.message : "No se pudo cargar el archivo." }));
    } finally {
      setSubiendo((estado) => ({ ...estado, [id]: false }));
    }
  };

  const set = (id: number, campo: keyof BloqueForm | string, valor: string, esValor = false) => {
    setMsg(null);
    setBloques((b) => ({
      ...b,
      [id]: esValor ? { ...b[id], valores: { ...b[id].valores, [campo]: valor } } : { ...b[id], [campo]: valor },
    }));
  };

  const enviar = (enviarAValidacion: boolean) => {
    if (enviarAValidacion) {
      const faltan = props.indicadores.filter((i) => camposFaltantes(i, valoresNum[i.id]).length > 0);
      if (
        faltan.length &&
        !window.confirm(
          `Hay datos vacíos en: ${faltan.map((f) => f.nombre).join(", ")}.\n\nSe registrarán como «pendiente de reporte» (no como cero). ¿Enviar de todas formas?`,
        )
      )
        return;
    }
    if (Object.values(subiendo).some(Boolean)) return;
    setAccion(enviarAValidacion ? "enviar" : "guardar");
    start(async () => {
      const r = await guardarRegistro({
        empresaId: props.empresa.id,
        areaId: props.areaId,
        anio: props.anio,
        mes: props.mes,
        responsable,
        enviar: enviarAValidacion,
        bloques: Object.fromEntries(
          props.indicadores.map((i) => [i.id, { valores: valoresNum[i.id], evidencia: unirEvidencias(bloques[i.id].evidencias), nota: bloques[i.id].nota }]),
        ),
      });
      setMsg({ ok: r.ok, texto: r.ok ? r.mensaje! : r.error! });
      setAccion(null);
      if (r.ok) router.refresh();
      document.getElementById("estado-registro")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const bloqueado = !props.editable;

  const acciones = (fila = false) => !bloqueado && (
    <div className={fila ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2"}>
      <button type="button" onClick={() => enviar(true)} disabled={pendiente || Object.values(subiendo).some(Boolean)} className={cx(btn.primary, "w-full")}>
        <Send className="h-4 w-4" /> {accion === "enviar" ? "Enviando…" : fila ? "Enviar" : "Enviar a validación"}
      </button>
      <button type="button" onClick={() => enviar(false)} disabled={pendiente || Object.values(subiendo).some(Boolean)} className={cx(btn.secondary, "w-full")}>
        <Save className="h-4 w-4" /> {accion === "guardar" ? "Guardando…" : fila ? "Borrador" : "Guardar borrador"}
      </button>
    </div>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* ---------------- Columna de avance (fija) ---------------- */}
      <aside id="estado-registro" className="scroll-mt-6 lg:sticky lg:top-6">
        <div className="rounded-2xl border border-line bg-card shadow-card">
          <div className="border-b border-line-2 p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[15px] font-semibold text-ink">Tu reporte</p>
              <EstadoBadge estado={props.estado ?? null} />
            </div>

            <div className="mt-4">
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="font-medium text-ink-2">Bloques completos</span>
                <span className="font-semibold tabular text-ink">
                  {completos} de {props.indicadores.length}
                </span>
              </div>
              <div className="mt-2 flex gap-1" aria-hidden>
                {avances.map((a, i) => (
                  <span
                    key={i}
                    className={cx("h-2 flex-1 rounded-full", a.estado === "completo" ? "bg-ok" : a.estado === "parcial" ? "bg-warn" : "bg-line")}
                  />
                ))}
              </div>
            </div>
          </div>

          <ol className="hidden space-y-0.5 p-2 lg:block">
            {props.indicadores.map((ind, i) => {
              const a = avances[i];
              return (
                <li key={ind.id}>
                  <a href={`#bloque-${ind.id}`} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] transition hover:bg-tint">
                    {a.estado === "completo" ? (
                      <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-ok" />
                    ) : a.estado === "parcial" ? (
                      <CircleDashed className="h-[18px] w-[18px] shrink-0 text-warn" />
                    ) : (
                      <Circle className="h-[18px] w-[18px] shrink-0 text-faint" />
                    )}
                    <span className={cx("flex-1", a.estado === "completo" ? "text-ink" : "text-ink-2")}>{ind.nombre}</span>
                    {a.estado === "parcial" && <span className="text-[12px] tabular text-muted">faltan {a.faltan}</span>}
                  </a>
                </li>
              );
            })}
          </ol>

          <div className="space-y-4 border-t border-line-2 p-5">
            {/* El responsable se define una sola vez, en Configuración */}
            <p className="text-[13.5px] text-ink-2">
              Responsable:{" "}
              {responsable ? (
                <span className="font-semibold text-ink">{responsable}</span>
              ) : (
                <Link href="/configuracion?tab=responsable" className="font-semibold text-brand hover:underline">
                  definir en Configuración
                </Link>
              )}
            </p>
            {props.fechaEnvio && (
              <p className="text-[13px] text-muted">
                Enviado el <span className="font-semibold text-ink-2">{props.fechaEnvio}</span>
              </p>
            )}
            <div className="hidden lg:block">{acciones()}</div>
            {!bloqueado && <p className="hidden text-[12.5px] leading-relaxed text-muted lg:block">Vacío = pendiente · 0 = valor real cero</p>}
          </div>
        </div>
      </aside>

      {/* ---------------- Bloques ---------------- */}
      <div className="min-w-0 space-y-5">
        {props.estado === "observado" && props.observacion && (
          <Aviso tono="bad" icon={<MessageSquareWarning className="h-5 w-5" />} titulo="Administración observó este registro">
            {props.observacion}
          </Aviso>
        )}
        {bloqueado && (
          <Aviso tono="neutral" icon={<Lock className="h-5 w-5" />} titulo={props.estado === "validado" ? "Mes validado" : "En revisión"}>
            {props.estado === "validado"
              ? "Cifras aprobadas, no se pueden modificar."
              : "Bloqueado mientras Administración lo revisa."}
          </Aviso>
        )}
        {msg && (
          <Aviso tono={msg.ok ? "ok" : "bad"} icon={msg.ok ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />} titulo={msg.ok ? "Listo" : "Revisa estos datos"}>
            <span className="whitespace-pre-line">{msg.texto}</span>
          </Aviso>
        )}

        {props.indicadores.map((ind, idx) => {
          const res = calcular(ind, leer, props.anio, props.mes, { porCodigo, meta: null });
          const grupos = agrupar(ind.campos);
          const a = avances[idx];
          return (
            <section key={ind.id} id={`bloque-${ind.id}`} className="scroll-mt-6 overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              <header className="flex flex-wrap items-start gap-3 border-b border-line-2 px-5 py-4">
                <span
                  className={cx(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-bold",
                    a.estado === "completo" ? "bg-ok text-white" : "bg-brand-50 text-brand ring-1 ring-inset ring-brand-100",
                  )}
                >
                  {a.estado === "completo" ? <Check className="h-4 w-4" /> : idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16.5px] font-semibold text-ink">{ind.nombre}</h3>
                </div>
              </header>

              <div className="grid grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_280px]">
                <div className="space-y-5 p-5">
                  {grupos.map(([grupo, campos]) => (
                    <fieldset key={grupo || "_"}>
                      {grupo && <legend className="mb-2 text-[13.5px] font-semibold text-brand">{grupo}</legend>}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {campos.map((c) => (
                          <CampoInput
                            key={c.key}
                            id={`${ind.id}-${c.key}`}
                            campo={c}
                            valor={bloques[ind.id].valores[c.key] ?? ""}
                            onChange={(v) => set(ind.id, c.key, v, true)}
                            disabled={bloqueado}
                          />
                        ))}
                      </div>
                    </fieldset>
                  ))}

                  <div className="grid grid-cols-1 gap-4 border-t border-dashed border-line pt-4 sm:grid-cols-2">
                    <ZonaCarga
                      className="sm:col-span-2"
                      onArchivos={(l) => void cargarEvidencias(ind.id, l)}
                      disabled={bloqueado || pendiente || subiendo[ind.id] || bloques[ind.id].evidencias.length >= MAX_EVIDENCIAS}
                      conExcel={aceptaExcel(props.areaId)}
                    >
                      <p className={labelCls}>
                        Evidencia <span className="text-bad">*</span>
                        <span className="ml-1 font-normal text-muted">(PDF, imagen o enlace)</span>
                      </p>
                      {bloques[ind.id].evidencias.length > 0 && (
                        <ul className="mb-2 space-y-2">
                          {bloques[ind.id].evidencias.map((ev, k) => (
                            <li key={k} className="flex items-center gap-2">
                              {esArchivoEvidencia(ev) ? (
                                <span className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-tint px-3.5 text-[14px]">
                                  {esImagenEvidencia(ev) ? <ImageIcon className="h-4 w-4 shrink-0 text-brand" /> : <FileText className="h-4 w-4 shrink-0 text-bad" />}
                                  {esImagenEvidencia(ev) ? (
                                    <button type="button" title="Ver imagen" onClick={() => void visor.abrir(bloques[ind.id].evidencias, ev)} className="truncate text-left font-medium text-brand hover:underline">
                                      {nombreEvidencia(ev)}
                                    </button>
                                  ) : (
                                    <button type="button" title="Abrir archivo" onClick={() => void abrirArchivo(ev)} className="truncate text-left font-medium text-brand hover:underline">
                                      {nombreEvidencia(ev)}
                                    </button>
                                  )}
                                  <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-ok" />
                                </span>
                              ) : (
                                <span className="relative min-w-0 flex-1">
                                  <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                                  <input
                                    value={ev}
                                    onChange={(e) => setEvidencias(ind.id, (l) => l.map((x, j) => (j === k ? e.target.value : x)))}
                                    disabled={bloqueado}
                                    placeholder="https://… (Drive, CRM, POS)"
                                    aria-label={`Enlace de evidencia ${k + 1}`}
                                    className={cx(inputCls, "pl-10", ev.trim() && !esEvidenciaValida(ev.trim(), props.areaId) && "border-bad")}
                                  />
                                </span>
                              )}
                              {!bloqueado && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEvidencias(ind.id, (l) => l.filter((_, j) => j !== k));
                                    // La foto quitada se borra del almacenamiento (si ningún registro guardado la usa)
                                    if (esArchivoEvidencia(ev)) void descartarEvidencia(ev).catch(() => undefined);
                                  }}
                                  aria-label={`Quitar evidencia ${k + 1}`}
                                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-line-2 hover:text-bad"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                      {!bloqueado && bloques[ind.id].evidencias.length < MAX_EVIDENCIAS && (
                        <div className="flex flex-wrap gap-2">
                          <label className={cx(btnSm.secondary, "cursor-pointer", (pendiente || subiendo[ind.id]) && "pointer-events-none opacity-55")}>
                            <Upload className="h-4 w-4" /> {subiendo[ind.id] ? "Subiendo…" : "Subir archivo"}
                            <input
                              type="file"
                              accept={aceptaExcel(props.areaId) ? ACCEPT_CON_EXCEL : ACCEPT_EVIDENCIA}
                              multiple
                              className="sr-only"
                              disabled={pendiente || subiendo[ind.id]}
                              onChange={(e) => {
                                const archivos = Array.from(e.currentTarget.files ?? []);
                                e.currentTarget.value = "";
                                void cargarEvidencias(ind.id, archivos);
                              }}
                              aria-label={`Subir PDF o imagen de evidencia para ${ind.nombre}`}
                            />
                          </label>
                          <button type="button" onClick={() => setEvidencias(ind.id, (l) => [...l, ""])} className={btnSm.ghost}>
                            <Plus className="h-4 w-4" /> Agregar enlace
                          </button>
                        </div>
                      )}
                      {errorEv[ind.id] && <p className="mt-1.5 text-[12.5px] text-bad">{errorEv[ind.id]}</p>}
                    </ZonaCarga>
                    <div>
                      <label htmlFor={`${ind.id}-nota`} className={labelCls}>
                        Comentario <span className="font-normal text-muted">(opcional)</span>
                      </label>
                      <input
                        id={`${ind.id}-nota`}
                        value={bloques[ind.id].nota}
                        onChange={(e) => set(ind.id, "nota", e.target.value)}
                        disabled={bloqueado}
                        placeholder="Contexto del resultado"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                {/* Resultado automático: se lee, no se edita */}
                <div className="border-t border-line-2 bg-tint p-5 2xl:border-l 2xl:border-t-0">
                  <p className="text-[13px] font-semibold text-ink-2">Resultado automático</p>
                  <p className={cx("mt-2 text-[26px] font-bold tracking-[-0.01em] tabular", res.principal === null ? "text-[18px] font-semibold text-muted" : "text-ink")}>
                    {res.principal !== null
                      ? fmtNumero(res.principal, res.unidad)
                      : res.disponibilidad === "parcial"
                        ? "Faltan datos"
                        : res.disponibilidad === "pendiente"
                          ? "Esperando datos"
                          : NO_CALCULABLE}
                  </p>
                  {res.detalle && <p className="text-[13px] text-muted">{res.detalle}</p>}
                  {res.principal !== null && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                      <Tendencia
                        texto={res.unidad === "porcentaje" || res.unidad === "rating" ? fmtVariacion(res.variacion, res.unidad) : fmtPct(res.crecimiento)}
                        favorable={res.favorable}
                        cambio={res.variacion}
                      />
                      vs. mes anterior
                    </div>
                  )}
                  {(res.extras.length > 0 || res.desglose.length > 0 || (res.principal !== null && res.unidad !== "porcentaje" && res.unidad !== "rating")) && (
                    <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[13px]">
                      {res.principal !== null && res.unidad !== "porcentaje" && res.unidad !== "rating" && (
                        <Fila label="Variación" valor={fmtVariacion(res.variacion, res.unidad)} />
                      )}
                      {res.extras.map((x) => (
                        <Fila key={x.label} label={x.label} valor={x.texto ?? fmtNumero(x.valor, x.unidad === "posicion" ? "posicion" : x.unidad)} />
                      ))}
                      {res.desglose.map((d) => (
                        <Fila
                          key={d.label}
                          label={d.label}
                          valor={`${d.valor === null ? "—" : fmtNumero(d.valor, d.unidad)}${d.unidad !== "porcentaje" && d.crecimiento !== null ? ` (${fmtPct(d.crecimiento)})` : ""}`}
                        />
                      ))}
                    </dl>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Acciones fijas en móvil */}
      {!bloqueado && (
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden">{acciones(true)}</div>
      )}      {visor.visor}
    </div>
  );
}

function Fila({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-2">{label}</dt>
      <dd className="text-right font-semibold tabular text-ink">{valor}</dd>
    </div>
  );
}

function Aviso({ tono, icon, titulo, children }: { tono: "ok" | "bad" | "neutral"; icon: React.ReactNode; titulo: string; children: React.ReactNode }) {
  const t = {
    ok: "border-ok/25 bg-ok-50 [&_.ic]:text-ok",
    bad: "border-bad/25 bg-bad-50 [&_.ic]:text-bad",
    neutral: "border-line bg-white [&_.ic]:text-brand",
  }[tono];
  return (
    <div role="status" className={cx("flex gap-3 rounded-2xl border p-4", t)}>
      <span className="ic mt-0.5 shrink-0">{icon}</span>
      <div className="text-[14px]">
        <p className="font-semibold text-ink">{titulo}</p>
        <div className="mt-0.5 text-ink-2">{children}</div>
      </div>
    </div>
  );
}

function agrupar(campos: Campo[]) {
  const m = new Map<string, Campo[]>();
  for (const c of campos) {
    const g = c.grupo ?? "";
    m.set(g, [...(m.get(g) ?? []), c]);
  }
  return [...m.entries()];
}

/** Campo numérico con unidad en segmento (S/, N.º, / 5). */
function CampoInput({ id, campo, valor, onChange, disabled }: { id: string; campo: Campo; valor: string; onChange: (v: string) => void; disabled: boolean }) {
  const prefijo = campo.unidad === "soles" ? "S/" : campo.unidad === "posicion" ? "N.º" : null;
  const sufijo = campo.unidad === "rating" ? "de 5" : null;
  const step = "any"; // se acepta cualquier decimal tal como lo escriban (3.78); el servidor valida enteros en cantidades
  const lleno = valor.trim() !== "";
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {campo.label}
        {campo.opcional ? <span className="ml-1 font-normal text-muted">(si corresponde)</span> : <span className="text-bad"> *</span>}
      </label>
      <div
        className={cx(
          "flex h-11 overflow-hidden rounded-xl border-[1.5px] bg-field shadow-[inset_0_1px_2px_rgb(24_33_30/0.06)] transition-[border-color,box-shadow]",
          "focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15",
          disabled ? "border-line bg-tint shadow-none" : lleno ? "border-[#7d8e85] hover:border-brand-200" : "border-field-line hover:border-[#93a39a]",
        )}
      >
        {prefijo && (
          <span className="grid min-w-[48px] place-items-center border-r border-line bg-tint px-2 text-[13.5px] font-semibold text-ink-2">{prefijo}</span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={campo.unidad === "posicion" ? 1 : 0}
          max={campo.unidad === "rating" ? 5 : undefined}
          step={step}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder="Sin dato"
          className="h-full w-full min-w-0 bg-transparent px-3.5 text-[15px] font-medium tabular text-ink outline-none placeholder:font-normal placeholder:text-muted disabled:text-ink-2"
        />
        {sufijo && <span className="grid place-items-center border-l border-line bg-tint px-3 text-[13px] text-ink-2">{sufijo}</span>}
      </div>
      {campo.ayuda && <p className="mt-1.5 text-[12.5px] text-muted">{campo.ayuda}</p>}
    </div>
  );
}
