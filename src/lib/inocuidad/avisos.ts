import "server-only";
import { db } from "@/lib/supabase";
import { vencimientosA } from "@/lib/diario";
import { diasEntre, domingoDe, fechaCorta, lunesDe, sumarDias } from "@/lib/gc";
import type { Catalogo } from "@/lib/types";
import type { UsuarioSesion } from "@/lib/permisos";
import { puedeRegistrar } from "@/lib/permisos";
import { fechasDe, type Actividad } from "./cronograma";

export type RecordatorioInocuidad = { clave: string; severidad: "alta" | "media"; titulo: string; detalle: string; empresa: string; href: string };

/**
 * Recordatorios del módulo de Inocuidad para la campanita (solo para quien llena el módulo):
 * actividades por hacer, la hoja de la semana, vencimientos cercanos y uniformes por renovar.
 * La clave lleva la fecha, así cada recordatorio vuelve a aparecer cuando cambia.
 */
export async function recordatoriosInocuidad(u: UsuarioSesion, cat: Catalogo, hoy: string): Promise<RecordatorioInocuidad[]> {
  const area = cat.areas.find((a) => a.slug === "inocuidad");
  if (!area || !puedeRegistrar(u, area.id)) return [];
  const ind = cat.indicadores.find((i) => i.area_id === area.id && i.codigo === "vencimientos");
  const s = db();
  const lunes = lunesDe(hoy);
  const [acts, regs, hojas, movs, entregas] = await Promise.all([
    s.from("inocuidad_actividad").select("id, empresa_id, nombre, descripcion, categoria, frecuencia, dias_semana, dia_mes, fecha_inicio, fecha_fin, hora, dias_aviso").eq("activo", true),
    s.from("inocuidad_actividad_registro").select("actividad_id, fecha").gte("fecha", sumarDias(hoy, -7)),
    s.from("inocuidad_inspeccion").select("empresa_id, completa").eq("semana_inicio", lunes),
    ind ? s.from("movimientos").select("empresa_id, fecha, tipo, valores").eq("indicador_id", ind.id) : Promise.resolve({ data: [] }),
    s.from("inocuidad_uniforme_entrega").select("mozo_id, empresa_id, vence, mozo:inocuidad_mozo!inner(activo)").eq("mozo.activo", true),
  ]);
  // Si las tablas del módulo aún no existen, no hay recordatorios
  if (acts.error) return [];

  const out: RecordatorioInocuidad[] = [];
  const base = "/areas/inocuidad";
  const hechos = new Set((regs.data ?? []).map((r) => `${r.actividad_id}|${r.fecha}`));
  const conHoja = new Map((hojas.data ?? []).map((h) => [h.empresa_id as number, h.completa as boolean]));
  const usadas = new Set<number>([...(acts.data ?? []).map((a) => a.empresa_id as number), ...conHoja.keys(), ...(entregas.data ?? []).map((e) => e.empresa_id as number)]);

  for (const e of cat.empresas) {
    // Actividades: de la semana pasada sin marcar, y las que entran en su ventana de aviso
    for (const a of (acts.data ?? []).filter((x) => x.empresa_id === e.id) as (Actividad & { empresa_id: number })[]) {
      for (const f of fechasDe(a, sumarDias(hoy, -7), sumarDias(hoy, a.dias_aviso))) {
        if (hechos.has(`${a.id}|${f}`)) continue;
        const atrasada = f < hoy;
        out.push({
          clave: `ino-act:${a.id}:${f}`,
          severidad: atrasada || f === hoy ? "alta" : "media",
          titulo: atrasada ? `${a.nombre}: sin marcar` : f === hoy ? `Hoy: ${a.nombre}` : `${a.nombre} (${fechaCorta(f)})`,
          detalle: atrasada ? `Era el ${fechaCorta(f)}. Márcala como cumplida o no cumplida.` : `Faltan ${diasEntre(hoy, f)} días.${a.hora ? ` Hora: ${a.hora.slice(0, 5)}.` : ""}`,
          empresa: e.nombre,
          href: `${base}/cronograma`,
        });
      }
    }

    // Inspección semanal: desde el viernes, si la hoja de la semana no está completa
    const dia = (new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7;
    if (dia >= 4 && conHoja.get(e.id) !== true && (usadas.has(e.id) || e.slug === "las-flores")) {
      out.push({
        clave: `ino-insp:${e.id}:${lunes}`,
        severidad: dia >= 6 ? "alta" : "media",
        titulo: conHoja.has(e.id) ? "Completa la inspección de la semana" : "Falta la inspección de la semana",
        detalle: `Semana del ${fechaCorta(lunes)} al ${fechaCorta(domingoDe(lunes))}.`,
        empresa: e.nombre,
        href: `${base}/inspeccion`,
      });
    }

    // Vencimientos: los vencidos y los que vencen en 30 días
    if (ind?.captura?.items) {
      const propios = (movs.data ?? []).filter((m) => m.empresa_id === e.id);
      if (propios.length)
        for (const v of vencimientosA(ind.captura.items, propios, hoy)) {
          if (v.estado !== "vencido" && v.estado !== "por_vencer") continue;
          out.push({
            clave: `ino-venc:${e.id}:${v.id}:${v.vence}`,
            severidad: v.estado === "vencido" ? "alta" : "media",
            titulo: v.estado === "vencido" ? `${v.nombre}: vencido` : `${v.nombre}: vence pronto`,
            detalle: `Vence el ${fechaCorta(v.vence)}. Registra la renovación.`,
            empresa: e.nombre,
            href: `${base}/vencimientos`,
          });
        }
    }

    // Uniformes: personas cuya última entrega ya venció
    const ultima = new Map<string, string>();
    for (const x of (entregas.data ?? []).filter((y) => y.empresa_id === e.id)) if ((ultima.get(x.mozo_id) ?? "") < x.vence) ultima.set(x.mozo_id, x.vence);
    const vencidos = [...ultima.values()].filter((v) => v < hoy).length;
    if (vencidos)
      out.push({
        clave: `ino-unif:${e.id}:${hoy.slice(0, 7)}:${vencidos}`,
        severidad: "media",
        titulo: `${vencidos} ${vencidos === 1 ? "uniforme vencido" : "uniformes vencidos"}`,
        detalle: "Pasaron 6 meses desde la última entrega.",
        empresa: e.nombre,
        href: `${base}/uniformes?ver=renovar`,
      });
  }
  return out;
}
