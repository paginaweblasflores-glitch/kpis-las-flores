import { ZONAS, aplicaEn, obsDe, obsTexto, zonaTexto, type Hallazgo, type Punto, type Respuesta, type Respuestas, type Zona } from "./core";

/** Campos de un hallazgo que la persona escribió a mano («id:campo»): no se reemplazan al cambiar las marcas. */
export type Editados = Set<string>;

/** Texto que le toca al hallazgo de un punto en un área: su observación o, si no tiene, el propio punto. */
const textoDe = (p: Punto, r: Respuesta, z: Zona) => obsDe(r, z).trim() || r.obs?.trim() || p.texto;

const deTabla = (h: Hallazgo, puntos: Punto[]) => (h.punto_numero == null ? undefined : puntos.find((p) => p.numero === h.punto_numero));

/**
 * Mantiene la tabla de hallazgos al día con las marcas: cada NC tiene su propia fila, una por punto y área,
 * con la observación de esa área como texto (hasta que se edite a mano).
 */
export function sincronizarHallazgos(puntos: Punto[], respuestas: Respuestas, hallazgos: Hallazgo[], editados: Editados): Hallazgo[] {
  let lista = hallazgos.map((h) => ({ ...h }));
  for (const p of puntos) {
    const r = respuestas[p.numero] ?? {};
    for (const { clave: z } of ZONAS) {
      const fila = lista.find((h) => h.punto_numero === p.numero && h.zonas.includes(z));
      if (r[z] === "NC" && aplicaEn(p.numero, z)) {
        if (!fila) {
          lista.push({ id: crypto.randomUUID(), punto_numero: p.numero, zonas: [z], zona_texto: zonaTexto([z], p.numero), hallazgo: textoDe(p, r, z), accion: "", responsable: "", plazo: "", estado: "pendiente" });
        } else if (!editados.has(`${fila.id}:hallazgo`)) fila.hallazgo = textoDe(p, r, z);
      } else if (fila && !fila.accion && !fila.responsable && !fila.plazo && !editados.has(`${fila.id}:hallazgo`)) {
        lista = lista.filter((h) => h !== fila); // se quitó el NC y la fila no tenía nada propio
      }
    }
  }
  return lista;
}

/**
 * Hojas guardadas cuando un punto con NC en varias áreas compartía una sola fila: se separa en una por área.
 * - Si el texto juntaba las observaciones, cada área se queda con la suya y con la misma acción, responsable y plazo.
 * - Si el texto era de una sola área, esa conserva todo y la otra (que no había entrado) queda pendiente de llenar.
 */
export function separarPorArea(puntos: Punto[], respuestas: Respuestas, hallazgos: Hallazgo[]): Hallazgo[] {
  return hallazgos.flatMap((h) => {
    const p = deTabla(h, puntos);
    if (!p || h.zonas.length < 2) return [h];
    const r = respuestas[p.numero] ?? {};
    const zonas = ZONAS.map((z) => z.clave).filter((z) => h.zonas.includes(z));
    const junto = h.hallazgo.trim() === obsTexto(r, zonas);
    const duena = zonas.find((z) => obsDe(r, z).trim() === h.hallazgo.trim()) ?? zonas[0];
    const lugarAutomatico = /^(Cocina|Azafate|Karaoke)(, (Azafate|Karaoke))* · ítem [\d/]+$/.test(h.zona_texto);
    return zonas.map((z): Hallazgo => {
      const suyo = { ...h, zonas: [z], zona_texto: lugarAutomatico || z !== duena ? zonaTexto([z], p.numero) : h.zona_texto };
      if (z === duena) return { ...suyo, hallazgo: junto ? textoDe(p, r, z) : h.hallazgo };
      if (junto) return { ...suyo, id: crypto.randomUUID(), hallazgo: textoDe(p, r, z) };
      return { ...suyo, id: crypto.randomUUID(), hallazgo: textoDe(p, r, z), accion: "", responsable: "", plazo: "", estado: "pendiente" };
    });
  });
}

/** Qué se escribió a mano en una hoja ya guardada: lo que no coincide con el texto automático. */
export function editadosDe(puntos: Punto[], respuestas: Respuestas, hallazgos: Hallazgo[]): string[] {
  return hallazgos.flatMap((h) => {
    const p = deTabla(h, puntos);
    if (!p || h.zonas.length !== 1) return [`${h.id}:hallazgo`, `${h.id}:zona_texto`];
    const [z] = h.zonas;
    return [...(h.hallazgo.trim() === textoDe(p, respuestas[p.numero] ?? {}, z) ? [] : [`${h.id}:hallazgo`]), ...(h.zona_texto === zonaTexto([z], p.numero) ? [] : [`${h.id}:zona_texto`])];
  });
}
