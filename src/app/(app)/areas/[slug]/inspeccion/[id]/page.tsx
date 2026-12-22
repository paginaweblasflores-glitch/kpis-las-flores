import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/supabase";
import { SLUG, contextoInocuidad, inspeccionPorId, puntosChecklist } from "@/lib/inocuidad/servidor";
import { domingoDe, estadoVencimiento, lunesDe, type Inspeccion } from "@/lib/inocuidad/core";
import { vencimientosA } from "@/lib/diario";
import { Editor } from "../editor";

export const metadata = { title: "Inspección semanal" };

/** Control general del MOF: clave de la hoja → opción del indicador «Cronograma de vencimientos». */
const MOF_A_OPCION: Record<string, string> = { itse: "itse", extintores: "extintores", fumigacion: "fumigacion", salud: "salud", primeros_auxilios: "auxilios" };

export default async function HojaInspeccion({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ semana?: string }> }) {
  const { slug, id } = await params;
  if (slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const base = `/areas/${SLUG}/inspeccion`;
  const hoy = ctx.hoy;

  let hoja: Inspeccion | null;
  if (id === "nueva") {
    if (!ctx.escribir) notFound();
    const sp = await searchParams;
    const semana = lunesDe(/^\d{4}-\d{2}-\d{2}$/.test(sp.semana ?? "") ? sp.semana! : hoy);
    const s = db();
    // Si ya existe la hoja de esa semana, se abre; si no, se empieza con el inspector y responsables de la última
    const [{ data: existe }, { data: ultimo }] = await Promise.all([
      s.from("inocuidad_inspeccion").select("id").eq("empresa_id", ctx.empresa.id).eq("semana_inicio", semana).maybeSingle(),
      s.from("inocuidad_inspeccion").select("inspector, responsables").eq("empresa_id", ctx.empresa.id).order("semana_inicio", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (existe) redirect(`${base}/${existe.id}`);

    // Control general del MOF: se toma de los vencimientos registrados (se puede cambiar en la hoja)
    let control: Inspeccion["control_mof"] = {};
    const iv = ctx.indicadores.vencimientos;
    if (iv?.captura?.items) {
      const { data: movs } = await s.from("movimientos").select("fecha, tipo, valores").eq("indicador_id", iv.id).eq("empresa_id", ctx.empresa.id);
      const estados = vencimientosA(iv.captura.items, movs ?? [], hoy);
      control = Object.fromEntries(
        Object.entries(MOF_A_OPCION)
          .map(([clave, op]) => {
            const v = estados.find((x) => x.id === op);
            return [clave, v ? estadoVencimiento(hoy, v.vence, 30).mof : ""];
          })
          .filter(([, m]) => m),
      );
    }
    hoja = {
      id: null,
      empresa_id: ctx.empresa.id,
      semana_inicio: semana,
      desde: semana,
      fecha_inspeccion: hoy >= semana && hoy <= domingoDe(semana) ? hoy : domingoDe(semana),
      inspector: ultimo?.inspector ?? "",
      respuestas: {},
      responsables: ultimo?.responsables ?? {},
      control_mof: control,
      observaciones: "",
      hallazgos: [],
    };
  } else {
    if (!z.uuid().safeParse(id).success) notFound();
    hoja = await inspeccionPorId(id);
    if (!hoja || !ctx.cat.empresas.some((e) => e.id === hoja!.empresa_id)) notFound();
  }

  const puntos = await puntosChecklist();
  const negocio = ctx.cat.empresas.find((e) => e.id === hoja.empresa_id)?.nombre ?? ctx.empresa.nombre;
  return <Editor base={base} inicial={hoja} puntos={puntos} hoy={hoy} negocio={negocio} soloLectura={!ctx.escribir} />;
}
