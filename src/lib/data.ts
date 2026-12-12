import { cache } from "react";
import { db } from "./supabase";
import { calcular, metaPara, serie, type Lector, type Resultado } from "./kpi";
import { ultimosMeses } from "./format";
import type { Catalogo, Empresa, Indicador, Registro, RegistroValor, Valores } from "./types";
import { valoresMensuales, type MovMes } from "./diario";
import { unstable_cache } from "next/cache";

const PAGINA = 1000;

/** Trae todas las filas de una consulta paginando (PostgREST limita a 1000). */
async function todo<T>(consulta: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const out: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta(desde, desde + PAGINA - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGINA) break;
  }
  return out;
}

/** Los días de publicidad se registran en cada publicidad pagada, no en los seguidores (script 20). */
function sinDiasDePublicidad(i: Indicador): Indicador {
  if (i.codigo !== "seguidores_redes") return i;
  const queda = (c: { key: string }) => !c.key.startsWith("dias_");
  return { ...i, campos: i.campos.filter(queda), captura: i.captura && { ...i.captura, campos: i.captura.campos?.filter(queda) } };
}

async function cargarCatalogo(): Promise<Catalogo> {
  const s = db();
  const [empresas, areas, indicadores, metas] = await Promise.all([
    s.from("empresas").select("*").eq("activo", true).order("orden"),
    s.from("areas").select("*").order("orden"),
    s.from("indicadores").select("*").eq("activo", true).order("area_id").order("orden"),
    s.from("metas").select("*"),
  ]);
  for (const r of [empresas, areas, indicadores, metas]) if (r.error) throw r.error;
  return {
    empresas: empresas.data!,
    areas: areas.data!,
    indicadores: (indicadores.data as Indicador[]).map(sinDiasDePublicidad),
    metas: (metas.data ?? []).map((m) => ({ ...m, meta: Number(m.meta), tolerancia: Number(m.tolerancia) })),
  };
}

const catalogoCacheado = unstable_cache(cargarCatalogo, ["catalogo-kpis-v7"], { revalidate: 300, tags: ["catalogo-kpis"] });
export const obtenerCatalogo = cache(async (): Promise<Catalogo> => catalogoCacheado());

export interface Dataset {
  registros: Registro[];
  valores: RegistroValor[];
  regPorClave: Map<string, Registro>;
  valPorClave: Map<string, RegistroValor>;
  /** Valores mensuales armados desde los registros diarios: empresa|indicador|año|mes */
  diario: Map<string, Valores>;
}

const claveReg = (e: number, a: number, y: number, m: number) => `${e}|${a}|${y}|${m}`;

function indexar(registros: Registro[], valores: RegistroValor[], diario: Map<string, Valores>): Dataset {
  return {
    diario,
    registros,
    valores,
    regPorClave: new Map(registros.map((r) => [claveReg(r.empresa_id, r.area_id, r.anio, r.mes), r])),
    valPorClave: new Map(valores.map((v) => [`${v.registro_id}|${v.indicador_id}`, v])),
  };
}

async function cargarDataset(
  incluirBorradores: boolean,
  areaId?: number,
): Promise<{ registros: Registro[]; valores: RegistroValor[]; movimientos: MovMes[] }> {
  const s = db();
  // Registros diarios: se piden a la vez que los reportes. Si la tabla aún no existe, se ignora.
  const pedidoMovimientos = todo<MovMes>((d, h) => {
    let q = s.from("movimientos").select("empresa_id, indicador_id, fecha, tipo, valores, creado_en").order("fecha").order("creado_en").range(d, h);
    if (areaId !== undefined) q = q.eq("area_id", areaId);
    return q;
  }).catch(() => [] as MovMes[]);
  const registros = await todo<Registro>((d, h) => {
    let q = s.from("registros").select("*").order("anio").order("mes").range(d, h);
    if (!incluirBorradores) q = q.neq("estado", "borrador");
    if (areaId !== undefined) q = q.eq("area_id", areaId);
    return q;
  });
  const ids = new Set(registros.map((r) => r.id));
  const valores: RegistroValor[] = [];
  const idsLista = [...ids];
  for (let inicio = 0; inicio < idsLista.length; inicio += 100) {
    const bloque = idsLista.slice(inicio, inicio + 100);
    if (!bloque.length) break;
    const filas = await todo<RegistroValor>((d, h) =>
      s
        .from("registro_valores")
        .select("registro_id, indicador_id, valores, evidencia, nota")
        .in("registro_id", bloque)
        .range(d, h),
    );
    valores.push(...filas);
  }
  return { registros, valores, movimientos: await pedidoMovimientos };
}

/**
 * Datos para paneles y reportes. Por defecto excluye borradores
 * (solo lo enviado, observado o validado es visible para terceros).
 */
export const obtenerDataset = cache(async (incluirBorradores = false, areaId?: number): Promise<Dataset> => {
  const consultor = unstable_cache(cargarDataset, ["dataset-kpis-v3"], { revalidate: 30, tags: ["datos-kpis"] });
  const [cat, { registros, valores, movimientos }] = await Promise.all([obtenerCatalogo(), consultor(incluirBorradores, areaId)]);
  return indexar(registros, valores, valoresMensuales(cat.indicadores, movimientos));
});

export function registroDe(ds: Dataset, empresaId: number, areaId: number, anio: number, mes: number) {
  return ds.regPorClave.get(claveReg(empresaId, areaId, anio, mes)) ?? null;
}

export function crearLector(cat: Catalogo, ds: Dataset, empresaId: number): Lector {
  const porCodigo = new Map(cat.indicadores.map((i) => [i.codigo, i]));
  return (codigo, anio, mes) => {
    const ind = porCodigo.get(codigo);
    if (!ind) return null;
    // Indicadores diarios: el mes se arma con sus registros sueltos
    // Indicadores diarios (Ventas, Marketing): el mes sale SOLO de sus registros por fecha;
    // nunca de reportes mensuales antiguos o de demostración
    if (ind.captura) {
      const dia = ds.diario.get(`${empresaId}|${ind.id}|${anio}|${mes}`);
      return dia ? { valores: dia, estado: "validado", evidencia: null } : null;
    }
    const reg = registroDe(ds, empresaId, ind.area_id, anio, mes);
    if (!reg) return null;
    const val = ds.valPorClave.get(`${reg.id}|${ind.id}`);
    if (!val) return null;
    return { valores: val.valores ?? {}, estado: reg.estado, evidencia: val.evidencia };
  };
}

export interface ResultadoIndicador {
  indicador: Indicador;
  resultado: Resultado;
  serie: { anio: number; mes: number; valor: number | null }[];
}

export function resultadosEmpresa(
  cat: Catalogo,
  ds: Dataset,
  empresa: Empresa,
  indicadores: Indicador[],
  anio: number,
  mes: number,
  meses = 12,
): ResultadoIndicador[] {
  const leer = crearLector(cat, ds, empresa.id);
  const porCodigo = new Map(cat.indicadores.map((i) => [i.codigo, i]));
  const periodo = ultimosMeses(anio, mes, meses);
  return indicadores.map((ind) => ({
    indicador: ind,
    resultado: calcular(ind, leer, anio, mes, { porCodigo, meta: metaPara(cat.metas, ind.id, empresa.id) }),
    serie: serie(ind, leer, periodo),
  }));
}

/** Responsable designado de cada área (lo guarda el área en Configuración). */
const responsablesCacheados = unstable_cache(
  async () => {
    const { data, error } = await db().from("usuarios").select("area_id, responsable").eq("activo", true).not("responsable", "is", null);
    if (error) return [] as [number, string][];
    return (data ?? []).filter((u) => u.area_id && u.responsable).map((u) => [u.area_id as number, u.responsable as string] as [number, string]);
  },
  ["responsables-area-v1"],
  { revalidate: 300, tags: ["responsables"] },
);
export const responsableDeArea = cache(async (areaId: number) => (await responsablesCacheados()).find(([a]) => a === areaId)?.[1] ?? null);

export const nombresUsuarios = cache(async () => {
  const { data } = await db().from("usuarios").select("id, nombre");
  return new Map((data ?? []).map((u) => [u.id as string, u.nombre as string]));
});
