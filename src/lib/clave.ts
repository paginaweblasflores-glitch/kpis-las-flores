/** Reglas de contraseña (las mismas en el navegador y en el servidor). */
const MIN = 8;
const MAX_BYTES = 72; // bcrypt ignora lo que pasa de 72 bytes

export const REGLA_CLAVE = `Mínimo ${MIN} caracteres, con letras y números.`;

export function errorClave(p: string): string | null {
  if (p.length < MIN) return `La contraseña debe tener al menos ${MIN} caracteres.`;
  if (new TextEncoder().encode(p).length > MAX_BYTES) return "La contraseña es demasiado larga.";
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return "La contraseña debe combinar letras y números.";
  return null;
}
