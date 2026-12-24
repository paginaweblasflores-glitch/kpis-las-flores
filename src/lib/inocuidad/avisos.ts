import "server-only";
import { db } from "@/lib/supabase";
import { paraEmpresa, vencimientosA } from "@/lib/diario";
import { domingoDe, fechaCorta, lunesDe, sumarDias } from "@/lib/gc";
import type { Catalogo } from "@/lib/types";
import type { UsuarioSesion } from "@/lib/permisos";
import { puedeRegistrar } from "@/lib/permisos";
import { conInformeSemanal, fechasDe, type Actividad } from "./cronograma";

export type RecordatorioInocuidad = { clave: string; severidad: "alta" | "media"; titulo: string; detalle: string; empresa: string; href: string };

/**
 * Recordatorios del módulo de Inocuidad para la campanita (solo para quien llena el módulo):
 * actividades del cronograma mensual, la hoja de la semana, hallazgos sin cerrar, vencimientos cercanos y uniformes por renovar.
 * La clave lleva la fecha o el conteo, así cada recordatorio vuelve a aparecer cuando cambia.
 */
export async function recordatoriosInocuidad(u: UsuarioSesion, cat: Catalogo, hoy: string): Promise<RecordatorioInocuidad[]> {
  const area = cat.areas.find((a) => a.slug === "inocuidad");
  if (!area || !puedeRegistrar(u, area.id)) return [];
  const ind = cat.indicadores.find((i) => i.area_id === area.id && i.codigo === "vencimientos");
  const s = db();
  const lunes = lunesDe(hoy);
  const [acts, regs, hojas, abiertos, movs, entregas] = await Promise.all([
    s.from("inocuidad_actividad").select("id, empresa_id, nombre, descripcion, categoria, frecuencia, dias_semana, dia_mes, fecha_inicio, fecha_fin, hora, dias_aviso").eq("activo", true),
    s.from("inocuidad_actividad_registro").select("actividad_id, fecha").gte("fecha", sumarDias(hoy, -7)),
    s.from("inocuidad_inspeccion").select("empresa_id, completa").eq("semana_inicio", lunes),
    s.from("inocuidad_hallazgo").select("empresa_id, inspeccion_id").neq("estado", "solucionado").order("creado_en"),
    ind ? s.from("movimientos").select("empresa_id, fecha, tipo, valores").eq("indicador_id", ind.id) : Promise.resolve({ data: [] }),
    s.from("inocuidad_uniforme_entrega").select("mozo_id, empresa_id, vence, mozo:inocuidad_mozo!inner(activo)").eq("mozo.activo", true),
  ]);
  // Si las tablas del módulo aún no existen, no hay recordatorios
  if (hojas.error) return [];

  const out: RecordatorioInocuidad[] = [];
  const base = "/areas/inocuidad";
  const conHoja = new Map((hojas.data ?? []).map((h) => [h.empresa_id as number, h.completa as boolean]));
  const usadas = new Set<number>([...conHoja.keys(), ...(entregas.data ?? []).map((e) => e.empresa_id as number)]);

  const hechas = new Set((regs.data ?? []).map((r) => `${r.actividad_id}|${r.fecha}`));
  // Negocios donde ya se lleva el módulo: Las Flores, el único de la persona o donde ya hay hojas o uniformes
  const seLleva = (e: { id: number; slug: string }) => usadas.has(e.id) || e.slug === "las-flores" || u.negocios?.length === 1;
  for (const e of cat.empresas) {
    // Cronograma mensual: una línea por actividad, la próxima que toca avisar o la última sin marcar
    const propias = (acts.data ?? []).filter((x) => x.empresa_id === e.id) as Actividad[];
    for (const a of seLleva(e) ? conInformeSemanal(propias, e.id) : propias) {
      const fechas = fechasDe(a, sumarDias(hoy, -7), sumarDias(hoy, a.dias_aviso)).filter((f) => !hechas.has(`${a.id}|${f}`));
      const f = fechas.find((x) => x >= hoy) ?? fechas.at(-1);
      if (!f) continue;
      const cuando = f === hoy ? "hoy" : f < hoy ? "tarde" : "antes";
      const hora = a.hora ? ` a las ${a.hora.slice(0, 5)}` : "";
      out.push({
        clave: `ino-act:${a.id}:${f}:${cuando}`,
        severidad: f <= hoy ? "alta" : "media",
        titulo: cuando === "tarde" ? `${a.nombre}: sin marcar` : cuando === "hoy" ? `Hoy: ${a.nombre}` : a.nombre,
        detalle: cuando === "tarde" ? `Era el ${fechaCorta(f)}. Márcala como cumplida o no cumplida.` : cuando === "hoy" ? `Te toca hoy${hora}.` : `Te toca el ${fechaCorta(f)}${hora}.`,
        empresa: e.nombre,
        href: `${base}/cronograma?mes=${f.slice(0, 7)}&dia=${f}`,
      });
    }

    // Inspección semanal: desde el viernes, si la hoja de la semana no está completa
    const dia = (new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7;
    if (dia >= 4 && conHoja.get(e.id) !== true && seLleva(e)) {
      out.push({
        clave: `ino-insp:${e.id}:${lunes}`,
        severidad: dia >= 6 ? "alta" : "media",
        titulo: conHoja.has(e.id) ? "Completa la inspección de la semana" : "Falta la inspección de la semana",
        detalle: `Semana del ${fechaCorta(lunes)} al ${fechaCorta(domingoDe(lunes))}.`,
        empresa: e.nombre,
        href: `${base}/inspeccion`,
      });
    }

    // Hallazgos sin solucionar: lleva a la hoja del más antiguo, donde se marca su cierre
    const pendientes = (abiertos.data ?? []).filter((x) => x.empresa_id === e.id);
    const n = pendientes.length;
    if (n)
      out.push({
        clave: `ino-hall:${e.id}:${hoy}:${n}`,
        severidad: "media",
        titulo: `${n} ${n === 1 ? "hallazgo sin solucionar" : "hallazgos sin solucionar"}`,
        detalle: "Márcalos en su hoja de inspección cuando se solucionen.",
        empresa: e.nombre,
        href: `${base}/inspeccion/${pendientes[0].inspeccion_id}`,
      });

    // Vencimientos: los vencidos y los que vencen en 30 días
    if (ind?.captura?.items) {
      const propios = (movs.data ?? []).filter((m) => m.empresa_id === e.id);
      if (propios.length)
        for (const v of vencimientosA(paraEmpresa(ind, e.id).captura!.items!, propios, hoy)) {
          if (v.estado !== "vencido" && v.estado !== "por_vencer") continue;
          out.push({
            clave: `ino-venc:${e.id}:${v.id}:${v.vence}`,
            severidad: v.estado === "vencido" ? "alta" : "media",
            titulo: v.estado === "vencido" ? `${v.nombre}: vencido` : `${v.nombre}: vence pronto`,
            detalle: `Vence el ${fechaCorta(v.vence)}. Registra la renovación.`,
            empresa: e.nombre,
            href: "/cronograma/inocuidad?registrar=1",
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
