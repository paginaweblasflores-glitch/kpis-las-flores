import { CalendarClock, CalendarDays, ClipboardCheck, ClipboardList, Gauge, GraduationCap, Shirt, type LucideIcon } from "lucide-react";

export interface Seccion {
  /** Ruta dentro del área: «» es la vista de indicadores (/areas/<area>) */
  slug: string;
  nombre: string;
  icono: LucideIcon;
}

/**
 * Módulos de trabajo de cada área. Lo que el área hace aquí alimenta solo sus indicadores:
 * no los vuelve a registrar en «Registrar datos». Las áreas sin módulo solo tienen sus indicadores.
 */
const MODULOS: Record<string, Seccion[]> = {
  inocuidad: [
    { slug: "", nombre: "Indicadores", icono: Gauge },
    { slug: "inspeccion", nombre: "Inspección semanal", icono: ClipboardCheck },
    { slug: "vencimientos", nombre: "Vencimientos", icono: CalendarClock },
    { slug: "capacitaciones", nombre: "Capacitaciones", icono: GraduationCap },
    { slug: "cronograma", nombre: "Cronograma", icono: CalendarDays },
    { slug: "uniformes", nombre: "Uniformes", icono: Shirt },
    { slug: "kpi", nombre: "Para el KPI", icono: ClipboardList },
  ],
};

export const tieneModulo = (slug: string) => slug in MODULOS;
export const seccionesDeArea = (slug: string): Seccion[] => MODULOS[slug] ?? [];

/** Indicadores que llena el módulo (por código): ya no se registran a mano. */
export const INDICADORES_DEL_MODULO = ["inspecciones", "registros_conformes", "hallazgos", "capacitaciones_inocuidad", "vencimientos"];
