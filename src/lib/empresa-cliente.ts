/** Negocio con el que se entra si aún no se eligió otro. */
export const EMPRESA_DEFECTO = "las-flores";
/** Un negocio sin elegir (o el antiguo «Toda la corporación») es el predeterminado. */
export const negocioValido = (slug: string | undefined) => (!slug || slug === "global" ? EMPRESA_DEFECTO : slug);

/**
 * Guarda el negocio elegido en el navegador al instante (la misma cookie que fija el servidor).
 * Así, si el usuario abre otra página antes de que el servidor responda, esa página ya
 * llega con el negocio correcto y no vuelve a pedirlo.
 */
export function recordarEmpresa(slug: string) {
  const seguro = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `kpi_empresa=${encodeURIComponent(negocioValido(slug))}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${seguro}`;
}
