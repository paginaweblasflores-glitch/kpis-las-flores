import { sumarDias } from "@/lib/gc";

export type Actividad = {
  id: string;
  nombre: string;
  descripcion: string | null;
  categoria: "inspeccion" | "reunion" | "capacitacion" | "otro";
  frecuencia: "unica" | "semanal" | "mensual";
  dias_semana: number[];
  dia_mes: number | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  hora: string | null;
  dias_aviso: number;
};

export const CATEGORIAS: Record<Actividad["categoria"], string> = {
  inspeccion: "Inspección",
  reunion: "Reunión",
  capacitacion: "Capacitación",
  otro: "Otra",
};

export type EstadoActividad = "pendiente" | "cumplida" | "no_cumplida" | "anulada";

/** Cuántos días antes avisa la campanita */
export const AVISOS = [
  { valor: "0", texto: "El mismo día" },
  { valor: "1", texto: "1 día antes" },
  { valor: "2", texto: "2 días antes" },
  { valor: "3", texto: "3 días antes" },
  { valor: "5", texto: "5 días antes" },
  { valor: "7", texto: "1 semana antes" },
  { valor: "15", texto: "15 días antes" },
  { valor: "30", texto: "30 días antes" },
];

/** Ya no tiene fechas desde hoy (queda en el calendario de los meses pasados) */
export const terminada = (a: Actividad, hoy: string) => (a.frecuencia === "unica" ? a.fecha_inicio < hoy : Boolean(a.fecha_fin && a.fecha_fin < hoy));

export const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

/**
 * Actividad que siempre está en el cronograma de cada negocio, sin programarla: todos los sábados se entrega
 * el informe a Administración. Solo se guarda en la base cuando se marca o se cambia su aviso.
 */
export const idInformeSemanal = (empresaId: number) => `00000000-0000-4000-8000-${String(empresaId).padStart(12, "0")}`;
export const actividadInforme = (empresaId: number): Actividad => ({
  id: idInformeSemanal(empresaId),
  nombre: "Entregar informes de avance a Administración",
  descripcion: null,
  categoria: "otro",
  frecuencia: "semanal",
  dias_semana: [6],
  dia_mes: null,
  fecha_inicio: "2026-12-19",
  fecha_fin: null,
  hora: null,
  dias_aviso: 1,
});
/** Las actividades programadas de un negocio más la fija (con el aviso que se le haya puesto). */
export function conInformeSemanal(actividades: Actividad[], empresaId: number): Actividad[] {
  const fija = actividadInforme(empresaId);
  const guardada = actividades.find((a) => a.id === fija.id);
  return [{ ...fija, dias_aviso: guardada?.dias_aviso ?? fija.dias_aviso }, ...actividades.filter((a) => a.id !== fija.id)];
}

/** Día de la semana ISO (1 = lunes … 7 = domingo) de una fecha AAAA-MM-DD. */
export const diaSemana = (f: string) => ((new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Fechas en que toca la actividad dentro del rango [desde, hasta]. */
export function fechasDe(a: Actividad, desde: string, hasta: string): string[] {
  const ini = a.fecha_inicio > desde ? a.fecha_inicio : desde;
  const fin = a.frecuencia === "unica" ? a.fecha_inicio : a.fecha_fin && a.fecha_fin < hasta ? a.fecha_fin : hasta;
  if (a.frecuencia === "unica") return a.fecha_inicio >= desde && a.fecha_inicio <= hasta ? [a.fecha_inicio] : [];
  const out: string[] = [];
  for (let f = ini; f <= fin; f = sumarDias(f, 1)) {
    if (a.frecuencia === "semanal" ? a.dias_semana.includes(diaSemana(f)) : Number(f.slice(8, 10)) === Math.min(a.dia_mes ?? 1, ultimoDia(f))) out.push(f);
  }
  return out;
}

const ultimoDia = (f: string) => new Date(Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)), 0)).getUTCDate();

export function textoFrecuencia(a: Actividad) {
  if (a.frecuencia === "unica") return "Una vez";
  if (a.frecuencia === "mensual") return `Cada mes, día ${a.dia_mes}`;
  if (a.dias_semana.length === 7) return "Todos los días";
  return `Cada ${[...a.dias_semana].sort().map((d) => DIAS[d - 1].toLowerCase()).join(", ")}`;
}
