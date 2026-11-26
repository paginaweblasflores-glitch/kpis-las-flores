export const EVIDENCIAS_BUCKET = "evidencias";
export const EVIDENCIAS_PREFIX = "evidencias/";
export const MAX_EVIDENCIA_BYTES = 20 * 1024 * 1024;

export function esPdfDeArea(ruta: string, areaId: number) {
  return ruta.startsWith(`${EVIDENCIAS_PREFIX}${areaId}/`) && ruta.toLowerCase().endsWith(".pdf") && !/[\r\n]/.test(ruta);
}

export function nombreEvidencia(ruta: string) {
  const nombre = ruta.split("/").pop() ?? "evidencia.pdf";
  try {
    return decodeURIComponent(nombre);
  } catch {
    return nombre;
  }
}

/** Máximo de evidencias (PDF + enlaces) por bloque. */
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

export const esPdfEvidencia = (x: string) => x.startsWith(EVIDENCIAS_PREFIX);

export function esEnlaceValido(x: string) {
  return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(x) && x.length <= 600;
}

/** Una entrada vale si es un PDF cargado para el área o un enlace http(s). */
export function esEvidenciaValida(x: string, areaId: number) {
  return esPdfEvidencia(x) ? esPdfDeArea(x, areaId) : esEnlaceValido(x);
}
