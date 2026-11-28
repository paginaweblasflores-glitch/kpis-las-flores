export const EVIDENCIAS_BUCKET = "evidencias";
export const EVIDENCIAS_PREFIX = "evidencias/";
export const MAX_EVIDENCIA_BYTES = 20 * 1024 * 1024;

/** Archivos aceptados como evidencia: PDF e imágenes (fotos, capturas). */
export const TIPOS_EVIDENCIA = [
  { ext: [".pdf"], mime: "application/pdf", tipo: "pdf" },
  { ext: [".jpg", ".jpeg"], mime: "image/jpeg", tipo: "imagen" },
  { ext: [".png"], mime: "image/png", tipo: "imagen" },
  { ext: [".webp"], mime: "image/webp", tipo: "imagen" },
] as const;

export const ACCEPT_EVIDENCIA = [...TIPOS_EVIDENCIA.flatMap((t) => t.ext), ...TIPOS_EVIDENCIA.map((t) => t.mime)].join(",");

/** Tipo de archivo según la extensión de la ruta o del nombre (null si no es aceptado). */
export function tipoPorNombre(nombre: string) {
  const n = nombre.toLowerCase();
  return TIPOS_EVIDENCIA.find((t) => t.ext.some((e) => n.endsWith(e))) ?? null;
}

/** Ruta de un archivo cargado para esta área (PDF o imagen). */
export function esArchivoDeArea(ruta: string, areaId: number) {
  return ruta.startsWith(`${EVIDENCIAS_PREFIX}${areaId}/`) && tipoPorNombre(ruta) !== null && !/[\r\n]/.test(ruta);
}

/** Se mantiene por compatibilidad con el código anterior. */
export const esPdfDeArea = esArchivoDeArea;

export const esImagenEvidencia = (ruta: string) => tipoPorNombre(ruta)?.tipo === "imagen";

export function nombreEvidencia(ruta: string) {
  const nombre = ruta.split("/").pop() ?? "evidencia";
  try {
    return decodeURIComponent(nombre);
  } catch {
    return nombre;
  }
}

/** Máximo de evidencias (archivos + enlaces) por bloque. */
export const MAX_EVIDENCIAS = 10;

/** La evidencia se guarda como texto: una entrada por línea (rutas de PDF o enlaces). */
export function partirEvidencias(texto: string | null | undefined) {
  return (texto ?? "")
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function unirEvidencias(lista: string[]) {
  return lista.map((x) => x.trim()).filter(Boolean).join("\n");
}

/** Entrada que es un archivo cargado (PDF o imagen), no un enlace. */
export const esArchivoEvidencia = (x: string) => x.startsWith(EVIDENCIAS_PREFIX);
export const esPdfEvidencia = esArchivoEvidencia;

export function esEnlaceValido(x: string) {
  return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(x) && x.length <= 600;
}

/** Una entrada vale si es un archivo cargado para el área o un enlace http(s). */
export function esEvidenciaValida(x: string, areaId: number) {
  return esArchivoEvidencia(x) ? esArchivoDeArea(x, areaId) : esEnlaceValido(x);
}
