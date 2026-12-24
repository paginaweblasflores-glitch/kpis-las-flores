import type { Area, Rol } from "./types";

export interface UsuarioSesion {
  id: string;
  usuario: string;
  nombre: string;
  cargo: string | null;
  rol: Rol;
  area_id: number | null;
  /** Negocios que lleva (id); null = todos */
  negocios: number[] | null;
}

export const ROL_LABEL: Record<Rol, string> = {
  gerencia: "Gerencia General",
  administracion: "Administración · Validador",
  sistemas: "Sistemas · Administrador",
  area: "Responsable de área",
};

/** Gerencia y Administración (que valida los cierres de todas las áreas) visualizan todas las áreas. */
export const veTodo = (u: UsuarioSesion) => u.rol === "gerencia" || u.rol === "administracion";

export const LAS_FLORES = 1;

/**
 * Administración de un negocio aparte (Hotel Umaru): ve y valida solo las áreas que tienen usuario propio en su
 * negocio, y mira los proyectos de Sistemas. Marketing y Logística atienden a toda la corporación.
 */
export const administraAparte = (u: UsuarioSesion) => u.rol === "administracion" && u.negocios !== null && !u.negocios.includes(LAS_FLORES);

/** Solo se registran datos del área propia. Gerencia no registra. */
export const puedeRegistrar = (u: UsuarioSesion, areaId?: number) =>
  u.rol !== "gerencia" && u.area_id !== null && (areaId === undefined || u.area_id === areaId);

/** Administración valida los cierres. */
export const puedeValidar = (u: UsuarioSesion) => u.rol === "administracion";

/** Ver la bandeja de validación (Gerencia en modo lectura). */
export const veValidacion = (u: UsuarioSesion) => u.rol === "administracion" || u.rol === "gerencia";

/** Sistemas administra usuarios y seguridad. */
export const gestionaUsuarios = (u: UsuarioSesion) => u.rol === "sistemas";

/** Gerencia aprueba metas y semáforos. */
export const gestionaMetas = (u: UsuarioSesion) => u.rol === "gerencia";

/** Historial de cambios */
export const veHistorial = (u: UsuarioSesion) => u.rol !== "area";

export function areasVisibles(u: UsuarioSesion, areas: Area[]) {
  return veTodo(u) ? areas : areas.filter((a) => a.id === u.area_id);
}

export const puedeVerArea = (u: UsuarioSesion, areaId: number) => veTodo(u) || u.area_id === areaId;
