export type Rol = "gerencia" | "administracion" | "sistemas" | "area";
export type EstadoRegistro = "borrador" | "enviado" | "observado" | "validado";
export type Calculo = "valor" | "ratio" | "saldo" | "rating";
export type UnidadCampo = "soles" | "numero" | "rating" | "posicion";
export type UnidadIndicador = "soles" | "numero" | "porcentaje" | "rating";

export interface Empresa {
  id: number;
  slug: string;
  nombre: string;
  razon_social: string | null;
  ruc: string | null;
  color: string;
  logo: string | null;
  logo_claro: string | null;
  icono: string | null;
  orden: number;
}

export interface Area {
  id: number;
  slug: string;
  nombre: string;
  descripcion: string | null;
  icono: string | null;
  orden: number;
  /** mensual: reporte del mes con validación; diario: registros sueltos por fecha */
  modo?: "mensual" | "diario";
}

export interface Campo {
  key: string;
  label: string;
  unidad: UnidadCampo;
  rol?: "num" | "den" | "abiertos" | "resueltos" | "calificacion" | "posicion" | "total";
  grupo?: string;
  opcional?: boolean;
  ayuda?: string;
  /** Dato complementario: no suma al valor principal, se muestra aparte */
  extra?: boolean;
}

/** Campo del formulario diario y cómo se lleva al mes. */
export interface CampoCaptura {
  key: string;
  label: string;
  unidad: UnidadCampo;
  agrega: "suma" | "ultimo";
  opcional?: boolean;
}

/** Formulario de captura de un indicador diario (Ventas, Marketing). */
export interface Captura {
  /** Montos sueltos que se suman: venta 1, venta 2... */
  lineas?: {
    key: string;
    label: string;
    unidad: UnidadCampo;
    /** Cada línea lleva un título (p. ej. «Eventos nocturnos») */
    titulo?: { label: string; ayuda?: string };
    /** Monto por red (Facebook, Instagram, TikTok): se puede pagar en una, dos o todas */
    redes?: { key: string; label: string }[];
  };
  campos?: CampoCaptura[];
  /** Un texto por registro (p. ej. el convenio firmado) */
  texto?: { label: string; ayuda?: string };
  /** El valor del mes es la cantidad de registros */
  conteo?: string;
  /** Presupuesto del mes, registrado aparte */
  presupuesto?: { key: string; label: string };
  evidencia: "obligatoria" | "opcional";
  /** rango: el área elige desde qué día hasta qué día es el registro (LlamaFood) */
  frecuencia?: "diaria" | "semanal" | "rango";
  /** false = solo tabla por fecha, sin gráfico (p. ej. TripAdvisor) */
  grafico?: boolean;
}

export interface LineaDetalle {
  titulo: string;
  montos: Record<string, number>;
}

export interface Movimiento {
  id: string;
  empresa_id: number;
  area_id: number;
  indicador_id: number;
  fecha: string;
  /** Último día del periodo (indicadores por rango); null = un solo día */
  fecha_hasta?: string | null;
  tipo: "registro" | "presupuesto";
  valores: Valores;
  /** Montos sueltos (ventas) o publicidades con título y monto por red */
  lineas: (number | LineaDetalle)[] | null;
  detalle: string | null;
  evidencia: string | null;
  creado_por: string | null;
  creado_en: string;
}

export interface Indicador {
  id: number;
  area_id: number;
  codigo: string;
  nombre: string;
  dato: string;
  resultado: string;
  calculo: Calculo;
  unidad: UnidadIndicador;
  sentido: "mayor" | "menor";
  acumulado_anual: boolean;
  permite_exceso: boolean;
  referencia_codigo: string | null;
  referencia_etiqueta: string | null;
  campos: Campo[];
  orden: number;
  captura?: Captura | null;
}

export interface Usuario {
  id: string;
  usuario: string;
  nombre: string;
  cargo: string | null;
  rol: Rol;
  area_id: number | null;
  activo?: boolean;
  ultimo_acceso?: string | null;
  responsable?: string | null;
}

export interface Registro {
  id: string;
  empresa_id: number;
  area_id: number;
  anio: number;
  mes: number;
  estado: EstadoRegistro;
  responsable: string | null;
  fecha_envio: string | null;
  observacion: string | null;
  creado_por: string | null;
  actualizado_por: string | null;
  validado_por: string | null;
  validado_en: string | null;
  creado_en: string;
  actualizado_en: string;
}

export type Valores = Record<string, number | null>;

export interface RegistroValor {
  registro_id: string;
  indicador_id: number;
  valores: Valores;
  evidencia: string | null;
  nota: string | null;
}

export interface Meta {
  id: number;
  indicador_id: number;
  empresa_id: number | null;
  operador: ">=" | "<=";
  meta: number;
  tolerancia: number;
  activo: boolean;
  aprobado_por: string | null;
  aprobado_en: string | null;
}

export interface Auditoria {
  id: number;
  registro_id: string | null;
  usuario_id: string | null;
  accion: string;
  detalle: Record<string, unknown> | null;
  creado_en: string;
}

export interface Catalogo {
  empresas: Empresa[];
  areas: Area[];
  indicadores: Indicador[];
  metas: Meta[];
}
