"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { EvidenciaEditor } from "@/components/evidencia-editor";
import { cn } from "@/lib/gc";
import { registrarCapacitacion, registrarHallazgo, registrarRenovacion } from "./acciones-inocuidad";
import { guardarOpciones } from "@/app/(app)/registrar/diario-actions";

type Opcion = { id: string; nombre: string; detalle?: string };
type Resultado = { ok?: string; error?: string } | null;

function Mensaje({ r }: { r: Resultado }) {
  if (!r) return null;
  return r.error ? (
    <p role="alert" className="rounded-md border border-bad/25 bg-bad/5 px-3 py-2 text-[13px] text-bad">
      {r.error}
    </p>
  ) : (
    <p role="status" className="rounded-md border border-ok/25 bg-ok/5 px-3 py-2 text-[13px] text-ok">
      {r.ok}
    </p>
  );
}

/** Registrar una renovación: queda en el indicador «Cronograma de vencimientos». */
export function FormRenovacion({ areaId, opciones, hoy, inicial = "" }: { areaId: number; opciones: Opcion[]; hoy: string; inicial?: string }) {
  const router = useRouter();
  const [opcion, setOpcion] = useState(inicial);
  const [fecha, setFecha] = useState(hoy);
  const [evidencia, setEvidencia] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [r, setR] = useState<Resultado>(null);
  const [pendiente, iniciar] = useTransition();

  return (
    <form
      className="space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setR(null);
        iniciar(async () => {
          const res = await registrarRenovacion({ opcion, fecha, evidencia });
          setR(res);
          if (res.ok) {
            setOpcion("");
            setEvidencia([]);
            router.refresh();
          }
        });
      }}
    >
      <div>
        <label className="label" htmlFor="ren-opcion">
          ¿Qué se renovó?
        </label>
        <select id="ren-opcion" required className="field" value={opcion} onChange={(e) => setOpcion(e.target.value)}>
          <option value="">Elige el control…</option>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="ren-fecha">
          Fecha de la renovación
        </label>
        <input id="ren-fecha" type="date" required max={hoy} className="field" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <p className="ayuda">El sistema calcula solo cuándo vence.</p>
      </div>
      <div>
        <span className="label">
          Evidencia <span className="font-normal text-subtle">(opcional)</span>
        </span>
        <EvidenciaEditor id="ren-evidencia" areaId={areaId} valor={evidencia} onChange={(f) => setEvidencia(f)} obligatoria={false} onSubiendo={setSubiendo} />
      </div>
      <Mensaje r={r} />
      <button type="submit" disabled={pendiente || subiendo} className="btn-primary w-full">
        {pendiente ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
        Registrar renovación
      </button>
    </form>
  );
}

/** Registrar una capacitación del plan como realizada: queda en el indicador «Capacitaciones». */
export function FormCapacitacion({ areaId, opciones, hoy, obligatoria, inicial = "" }: { areaId: number; opciones: Opcion[]; hoy: string; obligatoria: boolean; inicial?: string }) {
  const router = useRouter();
  const [opcion, setOpcion] = useState(inicial);
  const [fecha, setFecha] = useState(hoy);
  const [participantes, setParticipantes] = useState("");
  const [conforme, setConforme] = useState(true);
  const [evidencia, setEvidencia] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [r, setR] = useState<Resultado>(null);
  const [pendiente, iniciar] = useTransition();

  return (
    <form
      className="space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setR(null);
        iniciar(async () => {
          const res = await registrarCapacitacion({ opcion, fecha, participantes: Number(participantes), conforme, evidencia });
          setR(res);
          if (res.ok) {
            setOpcion("");
            setParticipantes("");
            setEvidencia([]);
            router.refresh();
          }
        });
      }}
    >
      <div>
        <label className="label" htmlFor="cap-opcion">
          Capacitación del plan
        </label>
        <select id="cap-opcion" required className="field" value={opcion} onChange={(e) => setOpcion(e.target.value)}>
          <option value="">Elige la capacitación…</option>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre}
              {o.detalle ? ` · ${o.detalle}` : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="cap-fecha">
            Fecha
          </label>
          <input id="cap-fecha" type="date" required max={hoy} className="field" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="cap-part">
            Participantes
          </label>
          <input id="cap-part" type="number" min={1} max={999} required inputMode="numeric" className="field" value={participantes} onChange={(e) => setParticipantes(e.target.value)} />
        </div>
      </div>
      <div>
        <span className="label">¿Conforme?</span>
        <div className="inline-flex rounded-md border border-line bg-card-2 p-0.5" role="radiogroup" aria-label="¿Conforme?">
          {[
            [true, "Sí"],
            [false, "No"],
          ].map(([v, t]) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={conforme === v}
              onClick={() => setConforme(v as boolean)}
              className={cn("h-8 rounded-md px-4 text-[13px] font-medium transition-colors", conforme === v ? "bg-white text-ink ring-1 ring-line-strong" : "text-muted hover:text-ink")}
            >
              {t as string}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">
          Lista firmada o fotos {!obligatoria && <span className="font-normal text-subtle">(opcional)</span>}
        </span>
        <EvidenciaEditor id="cap-evidencia" areaId={areaId} valor={evidencia} onChange={(f) => setEvidencia(f)} obligatoria={obligatoria} onSubiendo={setSubiendo} />
      </div>
      <Mensaje r={r} />
      <button type="submit" disabled={pendiente || subiendo} className="btn-primary w-full">
        {pendiente ? <LoaderCircle className="size-4 animate-spin" /> : <GraduationCap className="size-4" />}
        Registrar como realizada
      </button>
    </form>
  );
}

/** Agregar una capacitación al plan del año (la lista del indicador «Capacitaciones», igual para los tres negocios). */
export function FormPlan({ indicadorId, opciones }: { indicadorId: number; opciones: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [r, setR] = useState<Resultado>(null);
  const [pendiente, iniciar] = useTransition();
  return (
    <form
      className="space-y-3 border-t border-line p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setR(null);
        iniciar(async () => {
          const res = await guardarOpciones(indicadorId, [...opciones, { nombre }], opciones.map((o) => o.id));
          setR(res.ok ? { ok: `«${nombre.trim()}» se agregó al plan.` } : { error: res.error });
          if (res.ok) {
            setNombre("");
            router.refresh();
          }
        });
      }}
    >
      <label className="label" htmlFor="plan-nombre">
        Agregar al plan
      </label>
      <div className="flex gap-2">
        <input id="plan-nombre" required minLength={3} maxLength={120} className="field" placeholder="Nombre de la capacitación" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <button type="submit" disabled={pendiente} className="btn-ghost shrink-0">
          {pendiente ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
          Agregar
        </button>
      </div>
      <Mensaje r={r} />
    </form>
  );
}

/** Registrar un hallazgo fuera de la inspección semanal: suma al indicador «Hallazgos». */
export function FormHallazgo({ areaId, hoy }: { areaId: number; hoy: string }) {
  const router = useRouter();
  const vacio = { fecha: hoy, zona_texto: "", hallazgo: "", accion: "", responsable: "", plazo: "" };
  const [d, setD] = useState(vacio);
  const [evidencia, setEvidencia] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [r, setR] = useState<Resultado>(null);
  const [pendiente, iniciar] = useTransition();
  const campo = (k: keyof typeof vacio) => ({ value: d[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD({ ...d, [k]: e.target.value }) });

  return (
    <form
      className="space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setR(null);
        iniciar(async () => {
          const res = await registrarHallazgo({ ...d, evidencia });
          setR(res);
          if (res.ok) {
            setD(vacio);
            setEvidencia([]);
            router.refresh();
          }
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="hal-fecha">
            Fecha
          </label>
          <input id="hal-fecha" type="date" required max={hoy} className="field" {...campo("fecha")} />
        </div>
        <div>
          <label className="label" htmlFor="hal-zona">
            Lugar
          </label>
          <input id="hal-zona" maxLength={120} className="field" placeholder="Ej.: Cocina" {...campo("zona_texto")} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="hal-texto">
          Hallazgo
        </label>
        <textarea id="hal-texto" required minLength={3} maxLength={1000} rows={3} className="field h-auto py-2" placeholder="Qué se encontró" {...campo("hallazgo")} />
      </div>
      <div>
        <label className="label" htmlFor="hal-accion">
          Acción correctiva <span className="font-normal text-subtle">(opcional)</span>
        </label>
        <textarea id="hal-accion" maxLength={1000} rows={2} className="field h-auto py-2" {...campo("accion")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="hal-resp">
            Responsable
          </label>
          <input id="hal-resp" maxLength={120} className="field" {...campo("responsable")} />
        </div>
        <div>
          <label className="label" htmlFor="hal-plazo">
            Plazo
          </label>
          <input id="hal-plazo" maxLength={60} className="field" placeholder="Ej.: 2 días" {...campo("plazo")} />
        </div>
      </div>
      <div>
        <span className="label">
          Foto o evidencia <span className="font-normal text-subtle">(opcional)</span>
        </span>
        <EvidenciaEditor id="hal-evidencia" areaId={areaId} valor={evidencia} onChange={(f) => setEvidencia(f)} obligatoria={false} onSubiendo={setSubiendo} />
      </div>
      <Mensaje r={r} />
      <button type="submit" disabled={pendiente || subiendo} className="btn-primary w-full">
        {pendiente ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
        Registrar hallazgo
      </button>
    </form>
  );
}
