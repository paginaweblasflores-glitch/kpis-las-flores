import { FileSpreadsheet, Lock } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { crearLector, obtenerCatalogo, obtenerDataset } from "@/lib/data";
import { param, etiquetaVista, leerVista, type SearchParams } from "@/lib/periodo";
import { fmtFecha, fmtNumero, fmtPct, fmtVariacion, periodoLabel } from "@/lib/format";
import { calcular, metaPara } from "@/lib/kpi";
import { veTodo } from "@/lib/permisos";
import { SLUG as INOCUIDAD } from "@/lib/inocuidad/servidor";
import { InformeSemanal } from "./informe-semanal";
import { SelectorUrl } from "@/components/selector-url";
import { SelectorVista } from "@/components/selector-vista";
import { textoPrincipal } from "@/components/kpi-card";
import { Card, EstadoBadge, PageHeader, Vacio, cx, estadoLabel } from "@/components/ui";
import { AreaIcon } from "@/components/iconos";
import { Exportar, type FilaReporte } from "./exportar";
import type { EstadoRegistro } from "@/lib/types";
import { esDiaria, hoyLima } from "@/lib/diario";

export const metadata = { title: "Reportes" };

export default async function ReportesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const u = await requerirUsuario();
  const [cat, empresaSel, ds] = await Promise.all([obtenerCatalogo(), empresaSeleccionada(), obtenerDataset()]);

  const fEmpresa = empresaSel !== "global" ? empresaSel : "";
  const areasPermitidas = veTodo(u) ? cat.areas : cat.areas.filter((a) => a.id === u.area_id);
  const fArea = veTodo(u) ? param(sp, "area") ?? "" : areasPermitidas[0]?.slug ?? "";
  // Mes, Bimestre, Trimestre o Año (Gerencia y Administración: el año por defecto)
  const hoy = hoyLima();
  const vista = leerVista(sp, hoy, veTodo(u) ? "anio" : "mes");
  const fAnio = vista.anio;
  const mesesSel = vista.meses;
  const fEstado = (param(sp, "estado") ?? "") as EstadoRegistro | "";
  // Solo responsables de las áreas que el usuario puede ver (un área no ve nombres de otras áreas)
  const responsables = [
    ...new Set(ds.registros.filter((r) => areasPermitidas.some((a) => a.id === r.area_id) && cat.empresas.some((e) => e.id === r.empresa_id)).map((r) => r.responsable).filter(Boolean) as string[]),
  ].sort();
  const pedido = param(sp, "responsable") ?? "";
  const fResp = responsables.includes(pedido) ? pedido : "";
  const porCodigo = new Map(cat.indicadores.map((i) => [i.codigo, i]));

  const regs = ds.registros
    .filter((r) => r.anio === fAnio)
    .filter((r) => mesesSel.includes(r.mes))
    .filter((r) => !fEmpresa || cat.empresas.find((e) => e.id === r.empresa_id)?.slug === fEmpresa)
    .filter((r) => areasPermitidas.some((a) => a.id === r.area_id && !esDiaria(a)))
    .filter((r) => !fArea || cat.areas.find((a) => a.id === r.area_id)?.slug === fArea)
    .filter((r) => !fEstado || r.estado === fEstado)
    .filter((r) => !fResp || r.responsable === fResp)
    .sort((a, b) => a.empresa_id - b.empresa_id || a.mes - b.mes || a.area_id - b.area_id);

  const filas: FilaReporte[] = [];
  for (const r of regs) {
    const e = cat.empresas.find((x) => x.id === r.empresa_id)!;
    const a = cat.areas.find((x) => x.id === r.area_id)!;
    const leer = crearLector(cat, ds, e.id);
    for (const ind of cat.indicadores.filter((i) => i.area_id === a.id)) {
      const val = ds.valPorClave.get(`${r.id}|${ind.id}`);
      const res = calcular(ind, leer, r.anio, r.mes, { porCodigo, meta: metaPara(cat.metas, ind.id, e.id) });
      filas.push({
        empresa: e.nombre,
        area: a.nombre,
        periodo: periodoLabel(r.anio, r.mes),
        anio: r.anio,
        mes: r.mes,
        indicador: ind.nombre,
        datos: ind.campos
          .map((c) => {
            const v = val?.valores?.[c.key];
            return `${c.grupo ? c.grupo + " · " : ""}${c.label}: ${v === null || v === undefined ? (c.opcional ? "No aplica" : "Pendiente") : fmtNumero(v, c.unidad)}`;
          })
          .join("; "),
        resultado: textoPrincipal(res),
        resultadoNum: res.principal,
        unidad: res.unidad,
        variacion: res.principal === null ? "" : fmtVariacion(res.variacion, res.unidad),
        crecimiento: res.principal === null || res.unidad === "porcentaje" ? "" : fmtPct(res.crecimiento),
        complemento: res.extras.filter((x) => x.texto || x.valor !== null).map((x) => `${x.label}: ${x.texto ?? fmtNumero(x.valor, x.unidad === "posicion" ? "posicion" : x.unidad)}`).join("; "),
        estado: estadoLabel(r.estado),
        estadoClave: r.estado,
        responsable: r.responsable ?? "",
        fechaEnvio: fmtFecha(r.fecha_envio),
        evidencia: val?.evidencia ?? "",
      });
    }
  }

  // Ventas y Marketing registran por día: su mes se arma con esos registros (no hay reporte que validar)
  if (!fEstado && !fResp) {
    for (const e of cat.empresas.filter((x) => !fEmpresa || x.slug === fEmpresa)) {
      const leer = crearLector(cat, ds, e.id);
      for (const a of areasPermitidas.filter((x) => esDiaria(x) && (!fArea || x.slug === fArea))) {
        const inds = cat.indicadores.filter((i) => i.area_id === a.id);
        for (let mes = 1; mes <= 12; mes++) {
          if (!mesesSel.includes(mes)) continue;
          if (!inds.some((i) => ds.diario.has(`${e.id}|${i.id}|${fAnio}|${mes}`))) continue;
          for (const ind of inds) {
            const v = ds.diario.get(`${e.id}|${ind.id}|${fAnio}|${mes}`);
            const res = calcular(ind, leer, fAnio, mes, { porCodigo, meta: metaPara(cat.metas, ind.id, e.id) });
            filas.push({
              empresa: e.nombre,
              area: a.nombre,
              periodo: periodoLabel(fAnio, mes),
              anio: fAnio,
              mes,
              indicador: ind.nombre,
              datos: v
                ? ind.campos
                    .filter((c) => v[c.key] != null)
                    .map((c) => `${c.label}: ${fmtNumero(v[c.key], c.unidad)}`)
                    .join("; ")
                : "Sin registros",
              resultado: textoPrincipal(res),
              resultadoNum: res.principal,
              unidad: res.unidad,
              variacion: res.principal === null ? "" : fmtVariacion(res.variacion, res.unidad),
              crecimiento: res.principal === null || res.unidad === "porcentaje" ? "" : fmtPct(res.crecimiento),
              complemento: res.extras.filter((x) => x.texto || x.valor !== null).map((x) => `${x.label}: ${x.texto ?? fmtNumero(x.valor, x.unidad === "posicion" ? "posicion" : x.unidad)}`).join("; "),
              estado: "Registro diario",
              estadoClave: null,
              responsable: "",
              fechaEnvio: "",
              evidencia: "",
            });
          }
        }
      }
    }
    const ordenE = new Map(cat.empresas.map((x, i) => [x.nombre, i]));
    filas.sort((x, y) => (ordenE.get(x.empresa) ?? 0) - (ordenE.get(y.empresa) ?? 0) || x.mes - y.mes);
  }

  const empresaInforme = cat.empresas.find((e) => e.slug === fEmpresa);
  const titulo = [
    "Reporte de KPIs",
    fEmpresa ? cat.empresas.find((e) => e.slug === fEmpresa)?.nombre : "Todas las empresas",
    fArea ? cat.areas.find((a) => a.slug === fArea)?.nombre : veTodo(u) ? "Todas las áreas" : null,
    etiquetaVista(vista.anio, vista.vista, vista.n),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title="Reportes"
        subtitle={<span className="font-semibold text-ink">{fEmpresa ? cat.empresas.find((e) => e.slug === fEmpresa)?.nombre : "Toda la corporación"}</span>}
      />

      {/* Inocuidad: informe semanal para Administración (Administración y Gerencia lo ven con todas las áreas o con Inocuidad) */}
      {empresaInforme && (!fArea || fArea === INOCUIDAD) && areasPermitidas.some((a) => a.slug === INOCUIDAD) && <InformeSemanal empresa={empresaInforme} />}

      <div className="no-print mb-4">
        <SelectorVista anio={vista.anio} vista={vista.vista} n={vista.n} hoy={hoy} modo="periodo" />
      </div>

      <Card className="mb-5 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {veTodo(u) && (
            <SelectorUrl
              nombre="area"
              valor={fArea}
              etiqueta="Área"
              ancho="w-full"
              opciones={[{ value: "", label: "Todas las áreas" }, ...cat.areas.map((a) => ({ value: a.slug, label: a.nombre }))]}
            />
          )}
          {!veTodo(u) && areasPermitidas[0] && (
            // Las áreas solo ven sus propios datos: el área queda fija
            <div className="flex h-11 items-center gap-2 rounded-xl border-[1.5px] border-line bg-tint px-3.5 text-[14px] font-medium text-ink-2" title="Solo puedes ver los datos de tu área">
              <AreaIcon icono={areasPermitidas[0].icono} className="h-4 w-4 text-brand" />
              {areasPermitidas[0].nombre}
              <Lock className="ml-auto h-3.5 w-3.5 text-muted" />
            </div>
          )}
          <SelectorUrl
            nombre="responsable"
            valor={fResp}
            etiqueta="Responsable"
            ancho="w-full"
            opciones={[{ value: "", label: "Todos los responsables" }, ...responsables.map((r) => ({ value: r, label: r }))]}
          />
          <SelectorUrl
            nombre="estado"
            valor={fEstado}
            etiqueta="Estado"
            ancho="w-full"
            opciones={[
              { value: "", label: "Todos los estados" },
              { value: "validado", label: "Validados" },
              { value: "enviado", label: "En revisión" },
              { value: "observado", label: "Observados" },
            ]}
          />
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line-2 px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-bold text-ink">{titulo}</h2>
            <p className="text-[12px] text-muted">
              {filas.length} indicador(es)
            </p>
          </div>
          <Exportar filas={filas} titulo={titulo} usuario={u.nombre} />
        </div>
        {filas.length === 0 ? (
          <Vacio icon={<FileSpreadsheet className="h-5 w-5" />} titulo="Sin datos" />
        ) : (
          <div>
            {areasPermitidas.map((a) => {
              const filasArea = filas.slice(0, 600).filter((f) => f.area === a.nombre);
              if (!filasArea.length) return null;
              return (
                <section key={a.id} className="border-b border-line-2 last:border-0">
                  <div className="flex items-center gap-3 border-b border-line-2 bg-tint px-5 py-3">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-50 text-brand">
                      <AreaIcon icono={a.icono} className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-[14.5px] font-bold text-ink">{a.nombre}</h3>
                      <p className="text-[12px] text-muted">{filasArea.length} indicador(es)</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1080px] text-[12.5px]">
                      <thead>
                        <tr className="border-b border-line-2 text-left text-[11px] uppercase tracking-wider text-muted">
                          <th className="px-4 py-2.5 font-semibold">Empresa</th>
                          <th className="px-3 py-2.5 font-semibold">Periodo</th>
                          <th className="px-3 py-2.5 font-semibold">Indicador</th>
                          <th className="px-3 py-2.5 font-semibold">Datos registrados</th>
                          <th className="px-3 py-2.5 font-semibold">Resultado</th>
                          <th className="px-3 py-2.5 font-semibold">Variación</th>
                          <th className="px-3 py-2.5 font-semibold">Crec.</th>
                          <th className="px-3 py-2.5 font-semibold">Estado</th>
                          <th className="px-3 py-2.5 font-semibold">Responsable</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filasArea.map((f, i) => (
                          <tr key={i} className="border-b border-line-2 align-top last:border-0">
                            <td className="px-4 py-2 font-medium text-ink">{f.empresa}</td>
                            <td className="px-3 py-2 whitespace-nowrap text-ink-2">{f.periodo}</td>
                            <td className="px-3 py-2 font-semibold text-ink">{f.indicador}</td>
                            <td className="max-w-[300px] px-3 py-2 text-ink-2">{f.datos}</td>
                            <td className={cx("px-3 py-2 whitespace-nowrap font-bold tabular", f.resultadoNum === null ? "text-muted" : "text-ink")}>
                              {f.resultado}
                              {f.complemento && <p className="mt-0.5 whitespace-normal text-[11px] font-normal text-muted">{f.complemento}</p>}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap tabular text-ink-2">{f.variacion}</td>
                            <td className="px-3 py-2 whitespace-nowrap tabular text-ink-2">{f.crecimiento}</td>
                            <td className="px-3 py-2">
                              {f.estadoClave ? <EstadoBadge estado={f.estadoClave} /> : <span className="text-[12px] text-muted">{f.estado}</span>}
                            </td>
                            <td className="px-3 py-2 text-ink-2">{f.responsable}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
            {filas.length > 600 && <p className="px-5 py-3 text-[12px] text-muted">600 de {filas.length} filas · la descarga incluye todas</p>}
          </div>
        )}
      </Card>
    </div>
  );
}
