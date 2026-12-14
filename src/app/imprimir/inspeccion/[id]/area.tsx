import { Fragment } from 'react'
import { ZONAS, cumplimiento, numeroEn, obsDe, periodoTexto, puntosDe, type Conteo, type Inspeccion, type Punto } from '@/lib/inocuidad/core'

export const linea = 'inline-block min-w-[44mm] border-b border-black/70 align-bottom'
export const pagina = 'hoja-pagina mx-auto mb-6 w-[297mm] bg-white p-[10mm] shadow-md print:mb-0 print:w-auto print:p-0 print:shadow-none'

export const ESTILOS = `
  @page { size: A4 landscape; margin: 10mm; }
  .hoja-tabla { width: 100%; border-collapse: collapse; font-size: 8.5pt; line-height: 1.25; }
  .hoja-tabla th, .hoja-tabla td { border: 0.6pt solid #000; padding: 1.1mm 1.8mm; vertical-align: middle; }
  .hoja-tabla th { background: #e9e9e9; font-weight: 700; }
  .hoja-tabla tr { break-inside: avoid; }
  /* Un área completa (hasta 25 puntos) entra en una página */
  .hoja-area { line-height: 1.15; }
  .hoja-area th, .hoja-area td { padding: 0.5mm 1.8mm; }
  .hoja-grupo { break-after: avoid; }
  .hoja-pagina + .hoja-pagina { break-before: page; }
  @media print { html, body { background: #fff !important; } }
`

const GRUPOS = [
  { seccion: 'general', titulo: '1. Puntos de verificación' },
  { seccion: 'especifico', titulo: '2. Controles específicos y revisión documental' },
] as const

/** Todo lo de un área junto: sus puntos de verificación, sus controles específicos, su resultado y su firma. */
export function HojaArea({ hoja, puntos, zona, negocio, conteo: v }: {
  hoja: Inspeccion; puntos: Punto[]; zona: (typeof ZONAS)[number]; negocio: string; conteo: Conteo
}) {
  const suyos = puntosDe(puntos, zona.clave)
  return (
    <section className={pagina}>
      <header className="mb-[2mm] flex items-start justify-between gap-[6mm]">
        <div>
          <p className="text-[9pt] font-bold tracking-[0.02em]">{negocio} | INOCUIDAD</p>
          <p className="text-[10pt] text-black/70">Inspección semanal consolidada</p>
        </div>
        <p className="border-[0.8pt] border-black px-[3mm] py-[0.8mm] text-[10.5pt] font-bold uppercase">Área: {zona.nombre}</p>
      </header>
      <p className="mb-[1mm] text-[9.5pt]">
        Semana de inspección: {periodoTexto(hoja.desde, hoja.fecha_inspeccion)} &nbsp;|&nbsp; Inspector: <span className={linea}>{hoja.inspector}</span>
      </p>
      <p className="mb-[2mm] text-[8pt]">
        Marcar C = conforme, NC = no conforme, NA = no aplica, NV = no verificado. Evaluar mediante recorrido y revisión de registros de la semana. No sustituye los controles diarios.
      </p>
      <table className="hoja-tabla hoja-area">
        <thead>
          <tr>
            <th className="w-[9mm]">N.º</th><th className="w-[122mm] text-left">Punto</th>
            <th className="w-[27mm]">{zona.nombre}</th>
            <th className="text-left">Observación / evidencia</th>
          </tr>
        </thead>
        <tbody>
          {GRUPOS.map((g) => (
            <Fragment key={g.seccion}>
              <tr className="hoja-grupo"><th colSpan={4} className="text-left text-[9pt]">{g.titulo}</th></tr>
              {suyos.filter((p) => p.seccion === g.seccion).map((p) => {
                const r = hoja.respuestas[p.numero] ?? {}
                const marca = r[zona.clave]
                return (
                  <tr key={p.numero}>
                    <td className="text-center">{numeroEn(p.numero, zona.clave)}</td>
                    <td>{p.texto}</td>
                    <td className={`text-center text-[10pt] leading-none font-semibold ${marca === 'NC' ? 'text-[#b3261e]' : ''}`}>{marca ?? ''}</td>
                    <td>{obsDe(r, zona.clave)}{zona.clave === 'cocina' && r.obs ? ` ${r.obs}` : ''}</td>
                  </tr>
                )
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
      <div className="break-inside-avoid">
        <p className="mt-[2mm] text-[9pt]">
          {zona.nombre} en la semana: C {v.C} · NC {v.NC} · NA {v.NA} · NV {v.NV} &nbsp;|&nbsp; Cumplimiento: <b>{cumplimiento(v)}</b>
        </p>
        <div className="mt-[6mm] flex items-end gap-[12mm] text-[9pt]">
          <p className="italic">Responsable entrevistado: <span className={`${linea} min-w-[70mm]`}>{hoja.responsables[zona.clave]}</span></p>
          <p className="ml-auto w-[60mm] border-t border-black pt-[1mm] text-center text-[8.5pt]">Firma · {zona.nombre}</p>
        </div>
      </div>
    </section>
  )
}
