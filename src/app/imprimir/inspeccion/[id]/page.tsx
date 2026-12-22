import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { contextoInocuidad, inspeccionPorId, puntosChecklist } from '@/lib/inocuidad/servidor'
import { CONTROLES_MOF, ESTADOS_HALLAZGO, MARCAS, ZONAS, consolidar, cumplimiento } from '@/lib/inocuidad/core'
import { ESTILOS, HojaArea, pagina } from './area'
import { BarraImpresion } from './barra'

type Props = { params: Promise<{ id: string }> }

async function cargar(id: string) {
  const ctx = await contextoInocuidad()
  if (!z.uuid().safeParse(id).success) notFound()
  const [hoja, puntos] = await Promise.all([inspeccionPorId(id), puntosChecklist()])
  if (!hoja) notFound()
  const local = ctx.cat.empresas.find((e) => e.id === hoja.empresa_id)
  if (!local) notFound() // de otro negocio
  return { hoja, puntos, local }
}

/** El título es el nombre del archivo al «Guardar como PDF». */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { hoja, local } = await cargar((await params).id)
  return { title: { absolute: `Inspeccion semanal ${local?.nombre ?? ''} ${hoja.desde} al ${hoja.fecha_inspeccion}` } }
}

export default async function ImprimirInspeccion({ params }: Props) {
  const { hoja, puntos, local } = await cargar((await params).id)
  const c = consolidar(puntos, hoja.respuestas, hoja.hallazgos)
  const negocio = (local?.nombre ?? '').toUpperCase()
  const filasVacias = Math.max(0, 6 - hoja.hallazgos.length)   // espacio para escribir a mano, como en la hoja original
  const estadoTexto = (v: string) => ESTADOS_HALLAZGO.find((e) => e.valor === v)?.texto ?? v

  const cabecera = (
    <header className="mb-[3mm]">
      <p className="text-[9pt] font-bold tracking-[0.02em]">{negocio} | INOCUIDAD</p>
      <p className="text-[10pt] text-black/70">Inspección semanal consolidada</p>
    </header>
  )

  return (
    <div className="min-h-dvh bg-[#e7e4e0] py-6 print:bg-white print:py-0">
      <style>{ESTILOS}</style>
      <BarraImpresion volver={`/areas/inocuidad/inspeccion/${hoja.id}`} />

      <div className="font-[Arial,Helvetica,sans-serif] text-black">
        {/* Cada área completa; al final, hallazgos y consolidado */}
        {ZONAS.map((z) => <HojaArea key={z.clave} hoja={hoja} puntos={puntos} zona={z} negocio={negocio} conteo={c.porZona[z.clave]} />)}

        {/* Hallazgos, consolidado y firmas */}
        <section className={pagina}>
          {cabecera}
          <p className="text-[10pt] font-bold">Hallazgos, acuerdos e indicadores</p>
          <p className="mb-[2mm] text-[8.5pt]">
            Registrar cada NC o riesgo; indicar medida inmediata, responsable y plazo. Ante riesgo grave, comunicar de inmediato y aplicar la medida preventiva correspondiente conforme a la autoridad vigente.
          </p>
          <table className="hoja-tabla">
            <thead>
              <tr>
                <th className="w-[34mm] text-left">Área / ítem</th><th className="text-left">Hallazgo y riesgo</th><th className="text-left">Acción correctiva</th>
                <th className="w-[32mm] text-left">Responsable</th><th className="w-[22mm] text-left">Plazo</th><th className="w-[30mm] text-left">Verificación / cierre</th>
              </tr>
            </thead>
            <tbody>
              {hoja.hallazgos.map((h) => (
                <tr key={h.id}>
                  <td>{h.zona_texto}</td><td>{h.hallazgo}</td><td>{h.accion}</td><td>{h.responsable}</td><td>{h.plazo}</td><td>{estadoTexto(h.estado)}</td>
                </tr>
              ))}
              {Array.from({ length: filasVacias }, (_, i) => (
                <tr key={`v${i}`}><td className="h-[6mm]" /><td /><td /><td /><td /><td /></tr>
              ))}
            </tbody>
          </table>

          <p className="mt-[3mm] mb-[1.5mm] text-[10pt] font-bold">Consolidado semanal</p>
          <table className="hoja-tabla">
            <thead>
              <tr>
                <th className="w-[40mm] text-left">Área</th>{MARCAS.map((m) => <th key={m} className="w-[18mm]">{m}</th>)}
                <th className="w-[34mm]">Cumplimiento %</th><th>Hallazgos cerrados / exigibles</th>
              </tr>
            </thead>
            <tbody>
              {[...ZONAS.map((z) => ({ nombre: z.plural, v: c.porZona[z.clave] })), { nombre: 'Total', v: c.total }].map((f) => (
                <tr key={f.nombre} className={f.nombre === 'Total' ? 'font-bold' : ''}>
                  <td>{f.nombre}</td>{MARCAS.map((m) => <td key={m} className="text-center">{f.v[m]}</td>)}
                  <td className="text-center">{cumplimiento(f.v)}</td><td className="text-center">{f.v.cerrados} / {f.v.exigibles}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-[1.5mm] text-[8pt]">
            Cumplimiento = C ÷ (C + NC) × 100. Excluir NA y NV; informar los NV por separado. Si no hay criterios evaluados, consignar «sin evaluación». Consolidar por suma de criterios, no por promedio de porcentajes.
          </p>

          <div className="mt-[3mm] space-y-[2.5mm] text-[9pt]">
            <p>
              Control general (MOF):{' '}
              {CONTROLES_MOF.map((ctl) => (
                <span key={ctl.clave} className="mr-[3mm]">{ctl.texto} <span className="inline-block min-w-[24mm] border-b border-black/70">{hoja.control_mof[ctl.clave] ?? ''}</span></span>
              ))}
            </p>
            <p>KPIs actualizados: <b>Sí</b>, automáticamente desde el sistema de gestión al completar la hoja.</p>
            <p>Observaciones y requerimientos a Administración: <span className="inline border-b border-black/70">{hoja.observaciones}</span></p>
            <div className="grid grid-cols-5 gap-[6mm] pt-[10mm] text-center text-[8.5pt]">
              {['Firma Inocuidad', 'Cocina', 'Azafates', 'Karaoke', 'Administración'].map((f) => (
                <div key={f} className="border-t border-black pt-[1mm]">{f}</div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
