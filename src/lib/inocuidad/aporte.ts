import type { ItemLinea } from "@/lib/types";
import { fecha as fechaTexto } from "@/lib/gc";
import { ESTADOS_HALLAZGO, ZONAS, aplicaEn, consolidar, cumplimiento, domingoDe, numerosEn, obsTexto, type Hallazgo, type Inspeccion, type Punto } from "./core";

/** Lo que una hoja de inspección envía a los indicadores de Inocuidad (sin acceso a la base). */
type Mov = { valores: Record<string, number>; lineas: ItemLinea[] } | null;

/** Texto de un hallazgo para el indicador «Hallazgos» (como lo escribía Inocuidad a mano). */
export function comentarioHallazgo(h: Hallazgo & { cerrado_en?: string | null }, semana: string) {
  const estado = ESTADOS_HALLAZGO.find((e) => e.valor === h.estado)?.texto ?? h.estado;
  return [
    `${h.zona_texto || "Hallazgo"} (semana del ${fechaTexto(semana)}): ${h.hallazgo}.`,
    h.accion ? `Acción: ${h.accion}${h.responsable ? ` — responsable ${h.responsable}` : ""}${h.plazo ? `, plazo ${h.plazo}` : ""}.` : "",
    `Estado: ${estado}${h.cerrado_en ? ` el ${fechaTexto(h.cerrado_en)}` : ""}.`,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\.\./g, ".");
}

/**
 * Lo que una hoja completa aporta a cada indicador del mes:
 * - Inspecciones: 1 realizada.
 * - Registros conformes: cada punto BPM o PHS marcado (C o NC) en cada área es un registro revisado.
 * - Hallazgos: cada hallazgo de la hoja, con su acción y su estado.
 * Una hoja sin completar no aporta nada todavía.
 */
export function aporteDeHoja(hoja: Inspeccion, puntos: Punto[], completa: boolean): { inspecciones: Mov; registros: Mov; hallazgos: Mov } {
  if (!completa) return { inspecciones: null, registros: null, hallazgos: null };
  const c = consolidar(puntos, hoja.respuestas, hoja.hallazgos);
  const semana = `${fechaTexto(hoja.semana_inicio).slice(0, 5)} al ${fechaTexto(domingoDe(hoja.semana_inicio))}`;

  const inspecciones: Mov = {
    valores: { realizadas: 1 },
    lineas: [{ titulo: `Inspección semanal consolidada (Cocina, Azafate y Karaoke / barra), semana del ${semana}. Cumplimiento ${cumplimiento(c.total)}, ${c.total.NC} NC${hoja.inspector ? `. Inspector: ${hoja.inspector}` : ""}.`, evidencia: [] }],
  };

  const v = { revisados: 0, conformes: 0, revisados_bpm: 0, conformes_bpm: 0, revisados_phs: 0, conformes_phs: 0 };
  const lineas: ItemLinea[] = [];
  for (const p of puntos) {
    if (p.plan === "SEG") continue;
    const r = hoja.respuestas[p.numero] ?? {};
    const marcadas = ZONAS.filter((z) => aplicaEn(p.numero, z.clave) && (r[z.clave] === "C" || r[z.clave] === "NC"));
    if (!marcadas.length) continue;
    const t = p.plan.toLowerCase() as "bpm" | "phs";
    let nc = 0;
    for (const z of marcadas) {
      const ok = r[z.clave] === "C";
      v.revisados++;
      v[`revisados_${t}`]++;
      if (ok) {
        v.conformes++;
        v[`conformes_${t}`]++;
      } else nc++;
    }
    const detalle = marcadas.map((z) => `${z.nombre.split(" ")[0]} ${r[z.clave]}`).join(" · ");
    const obs = obsTexto(r, marcadas.filter((z) => r[z.clave] === "NC").map((z) => z.clave));
    lineas.push({ tipo: t, ok: nc === 0, titulo: `Ítem ${numerosEn(p.numero, marcadas.map((z) => z.clave))}: ${p.texto} (${detalle})${obs ? ` — ${obs}` : ""} · semana del ${semana}`, evidencia: [] });
  }
  const registros: Mov = v.revisados ? { valores: v, lineas } : null;

  const hallazgos: Mov = hoja.hallazgos.length
    ? { valores: { valor: hoja.hallazgos.length }, lineas: hoja.hallazgos.map((h) => ({ titulo: comentarioHallazgo(h, hoja.semana_inicio), evidencia: [] })) }
    : null;

  return { inspecciones, registros, hallazgos };
}


/** Texto de un hallazgo registrado fuera de la inspección, para el indicador «Hallazgos». */
export function textoHallazgoRegistro(h: { fecha: string; zona_texto: string | null; hallazgo: string; accion: string | null; responsable: string | null; plazo: string | null; estado: string; cerrado_en: string | null }) {
  const estado = ESTADOS_HALLAZGO.find((e) => e.valor === h.estado)?.texto ?? h.estado;
  return [
    `${h.zona_texto || "Hallazgo"} (${fechaTexto(h.fecha)}): ${h.hallazgo}.`,
    h.accion ? `Acción: ${h.accion}${h.responsable ? ` — responsable ${h.responsable}` : ""}${h.plazo ? `, plazo ${h.plazo}` : ""}.` : "",
    `Estado: ${estado}${h.cerrado_en ? ` el ${fechaTexto(h.cerrado_en)}` : ""}.`,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\.\./g, ".");
}
