import { crearLector, registroDe, type Dataset } from "./data";
import { calcular, metaPara } from "./kpi";
import { fmtNumero, fmtPct, fmtVariacion, periodoLabel } from "./format";
import { puedeValidar, veTodo, type UsuarioSesion } from "./permisos";
import type { Area, Catalogo, Empresa } from "./types";
import { esDiaria, hoyLima, partesFecha } from "./diario";

export type TipoAlerta = "pendiente" | "observado" | "por_validar" | "meta" | "tendencia" | "incompleto" | "inconsistencia";

export interface Alerta {
  tipo: TipoAlerta;
  severidad: "alta" | "media" | "baja";
  titulo: string;
  detalle: string;
  empresa: Empresa;
  area: Area;
  href: string;
  /** Código del indicador, si el aviso es de un indicador */
  indicador?: string;
  /** Identificador estable: permite recordar si el usuario ya vio o abrió el aviso */
  clave: string;
}

export const TIPO_ALERTA_LABEL: Record<TipoAlerta, string> = {
  pendiente: "Reporte pendiente",
  observado: "Registro observado",
  por_validar: "Por validar",
  meta: "Fuera de meta",
  tendencia: "Tendencia desfavorable",
  incompleto: "Datos incompletos",
  inconsistencia: "Dato inconsistente",
};

/** Umbral de caída relevante para alertas de tendencia. */
const UMBRAL_PCT = 10;
const UMBRAL_PP = 5;

export function calcularAlertas(
  cat: Catalogo,
  ds: Dataset,
  dsPropio: Dataset | null,
  u: UsuarioSesion,
  empresas: Empresa[],
  areas: Area[],
  anio: number,
  mes: number,
): Alerta[] {
  const out: Omit<Alerta, "clave">[] = [];
  const periodo = periodoLabel(anio, mes);
  const porCodigo = new Map(cat.indicadores.map((i) => [i.codigo, i]));
  const params = `anio=${anio}&mes=${mes}`;
  // El mes en curso aún no termina: sus sumas (ventas del 1 al hoy) no se comparan con un mes completo
  const hoy = partesFecha(hoyLima());
  const mesEnCurso = anio === hoy.anio && mes === hoy.mes;

  for (const e of empresas) {
    const leer = crearLector(cat, ds, e.id);
    for (const a of areas) {
      // Estado del registro (para el área propia se consideran también los borradores)
      const reg = registroDe(dsPropio && a.id === u.area_id ? dsPropio : ds, e.id, a.id, anio, mes);
      const ir = (to: string) => `/ir?empresa=${e.slug}&to=${encodeURIComponent(to)}`;
      const hrefRegistrar = ir(`/registrar?${params}`);
      const hrefArea = ir(`/areas/${a.slug}?${params}`);
      const propia = a.id === u.area_id && u.rol !== "gerencia";

      // Ventas y Marketing registran por día: no tienen reporte mensual que enviar
      if (esDiaria(a)) {
        // solo se revisan sus indicadores (abajo)
      } else if (!reg || reg.estado === "borrador") {
        out.push({
          tipo: "pendiente",
          severidad: "media",
          titulo: `${a.nombre} no ha enviado ${periodo}`,
          detalle: reg ? "Borrador sin enviar" : "Sin datos",
          empresa: e,
          area: a,
          href: propia ? hrefRegistrar : hrefArea,
        });
        continue;
      }
      if (reg && !esDiaria(a) && reg.estado === "observado") {
        out.push({
          tipo: "observado",
          severidad: "alta",
          titulo: `${a.nombre}: registro observado`,
          detalle: reg.observacion ?? "Requiere corrección",
          empresa: e,
          area: a,
          href: propia ? hrefRegistrar : `/validacion/${reg.id}`,
        });
      }
      if (reg && !esDiaria(a) && reg.estado === "enviado" && puedeValidar(u)) {
        out.push({
          tipo: "por_validar",
          severidad: "media",
          titulo: `${a.nombre} envió ${periodo}`,
          detalle: "",
          empresa: e,
          area: a,
          href: `/validacion/${reg.id}`,
        });
      }

      // Indicadores
      for (const ind of cat.indicadores.filter((i) => i.area_id === a.id)) {
        const r = calcular(ind, leer, anio, mes, { porCodigo, meta: metaPara(cat.metas, ind.id, e.id) });
        if (r.disponibilidad === "parcial") {
          out.push({
            tipo: "incompleto",
            indicador: ind.codigo,
            severidad: "baja",
            titulo: `${ind.nombre}: faltan datos`,
            detalle: "Campos vacíos",
            empresa: e,
            area: a,
            href: hrefArea,
          });
        }
        if (ind.calculo === "ratio" && !ind.permite_exceso && r.principal !== null && r.principal > 100) {
          out.push({
            tipo: "inconsistencia",
            indicador: ind.codigo,
            severidad: "alta",
            titulo: `${ind.nombre}: supera el 100 %`,
            detalle: `Logrado mayor que el total (${r.detalle})`,
            empresa: e,
            area: a,
            href: hrefArea,
          });
        }
        if (r.semaforo === "rojo" && r.meta) {
          out.push({
            tipo: "meta",
            indicador: ind.codigo,
            severidad: "alta",
            titulo: `${ind.nombre}: ${fmtNumero(r.principal, r.unidad)}`,
            detalle: `Meta ${r.meta.operador} ${fmtNumero(r.meta.meta, r.unidad)}`,
            empresa: e,
            area: a,
            href: hrefArea,
          });
        }
        if (r.favorable === false && !(esDiaria(a) && mesEnCurso)) {
          const caida =
            r.unidad === "porcentaje"
              ? Math.abs(r.variacion ?? 0) >= UMBRAL_PP
              : r.crecimiento !== null && Math.abs(r.crecimiento) >= UMBRAL_PCT;
          if (caida) {
            out.push({
              tipo: "tendencia",
              indicador: ind.codigo,
              severidad: "media",
              titulo: `${ind.nombre}: ${r.unidad === "porcentaje" ? fmtVariacion(r.variacion, r.unidad) : fmtPct(r.crecimiento)}`,
              detalle: `${fmtNumero(r.anterior, r.unidad)} → ${fmtNumero(r.principal, r.unidad)}`,
              empresa: e,
              area: a,
              href: hrefArea,
            });
          }
        }
      }
    }
  }

  const orden = { alta: 0, media: 1, baja: 2 };
  return out
    .map((x) => ({ ...x, clave: [x.tipo, x.empresa.slug, x.area.slug, x.indicador ?? "", `${anio}-${mes}`].join("|") }))
    .sort((x, y) => orden[x.severidad] - orden[y.severidad]);
}

/** Empresas y áreas que le corresponden al usuario según su rol y el selector de negocio. */
export function alcance(u: UsuarioSesion, cat: Catalogo, empresaSel: string) {
  const empresas = empresaSel === "global" ? cat.empresas : cat.empresas.filter((e) => e.slug === empresaSel);
  const areas = veTodo(u) ? cat.areas : cat.areas.filter((a) => a.id === u.area_id);
  return { empresas: empresas.length ? empresas : cat.empresas, areas };
}
