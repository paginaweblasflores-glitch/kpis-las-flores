import { AlertTriangle, CalendarClock, CalendarDays, ClipboardCheck, Gauge, GraduationCap, Shirt, type LucideIcon } from "lucide-react";

export interface Seccion {
  /** Ruta dentro del área: «» es la vista de indicadores (/areas/<area>) */
  slug: string;
  nombre: string;
  icono: LucideIcon;
  /** Si la sección vive en otra ruta (p. ej. el cronograma anual) */
  href?: string;
  /** Módulo propio: va en el menú debajo del área, no dentro de su desplegable de tareas */
  aparte?: boolean;
}

/**
 * Módulos de trabajo de cada área. Lo que el área hace aquí alimenta solo sus indicadores:
 * no los vuelve a registrar en «Registrar datos». Las áreas sin módulo solo tienen sus indicadores.
 */
const MODULOS: Record<string, Seccion[]> = {
  // De lo más usado a lo menos; cada módulo llena su indicador
  inocuidad: [
    { slug: "", nombre: "Indicadores", icono: Gauge },
    { slug: "inspeccion", nombre: "Inspección semanal", icono: ClipboardCheck },
    { slug: "hallazgos", nombre: "Hallazgos", icono: AlertTriangle },
    { slug: "capacitaciones", nombre: "Capacitaciones", icono: GraduationCap },
    { slug: "uniformes", nombre: "Uniformes", icono: Shirt },
    { slug: "vencimientos", nombre: "Cronograma de vencimientos", icono: CalendarClock, href: "/cronograma/inocuidad" },
    { slug: "cronograma", nombre: "Cronograma mensual", icono: CalendarDays, aparte: true },
  ],
};

export const tieneModulo = (slug: string) => slug in MODULOS;
export const seccionesDeArea = (slug: string): Seccion[] => MODULOS[slug] ?? [];

/** Indicadores que llena el módulo (por código): ya no se registran a mano. */
export const INDICADORES_DEL_MODULO = ["inspecciones", "registros_conformes", "hallazgos", "capacitaciones_inocuidad", "vencimientos"];

/** Ruta de una sección del área. */
export const rutaSeccion = (area: string, s: Seccion) => s.href ?? (s.slug ? `/areas/${area}/${s.slug}` : `/areas/${area}`);
