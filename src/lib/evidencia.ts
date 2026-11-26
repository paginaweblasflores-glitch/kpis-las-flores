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
