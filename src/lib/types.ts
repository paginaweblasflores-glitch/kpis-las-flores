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
  /** Negocios donde existe el área (Maitre: solo Umaru); null = todos */
  negocios?: number[] | null;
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

/** Opción de una lista (manual, capacitación, certificado...) */
export interface OpcionLista {
  id: string;
  nombre: string;
  /** Vencimientos: cada cuántos meses se renueva */
  meses?: number;
  /** Solo para estos negocios (almacenes); sin esto, vale para todos */
  empresas?: number[];
  /** Precios: lo compra Logística, así que se anota también la cantidad (el total sale solo) */
  logistica?: boolean;
  /** Unidad en que se compra siempre (saco, litro, caja...): cantidad y precio van en esta unidad */
  unidad?: string;
}

/** Registros cualitativos: cada fila es un texto o una opción de la lista y cuenta como uno. */
export interface ItemsCaptura {
  label: string;
  titulo: { label: string; ayuda?: string; largo?: boolean };
  /** Si existe, el título se elige de esta lista (la edita el área) */
  opciones?: OpcionLista[];
  /** Lista propia de un negocio aparte (id del negocio → su lista); sin ella vale «opciones» */
  listas?: Record<string, OpcionLista[]>;
  /** En vez del título, una tabla de productos con Kardex, Stock actual y la diferencia calculada */
  tabla?: { id: string; nombre: string }[];
  /** Cada fila es de un tipo (BPM, PHS), con sus propias cuentas */
  tipos?: { key: string; label: string }[];
  /** Cada fila lleva su propia evidencia */
  evidencia?: boolean;
  /** La evidencia de la fila es un archivo con este nombre (Excel, PDF o imagen) */
  archivo?: string;
  /** fija: la define Sistemas, el área no la edita; permanente: el área la define una vez (productos) y edita cada uno en su fila */
  lista?: "fija" | "permanente";
  /** plan: avance del año sobre la lista; vencimientos: cuántos están vigentes; precios: último precio de cada producto */
  modo?: "plan" | "vencimientos" | "precios";
  /** Valor donde se guarda la cantidad (o el avance del plan / los vigentes) */
  cuenta: string;
  /** plan y vencimientos: valor con el tamaño de la lista */
  total?: string;
  /** Cada opción de la lista se registra una sola vez al mes (Conteo 1…4) */
  unicaAlMes?: boolean;
  /** Sí / No por fila (conforme, se solucionó) */
  estado?: { key: string; label: string };
  /** Cantidad por fila (participantes) o precio en soles */
  numero?: { key: string; label: string; unidad?: "soles" };
  /** El sistema guarda solo la fecha y hora en que se registró cada fila (conteos) */
  sello?: boolean;
  /** Textos adicionales por fila; «cuenta» suma las filas donde se llenó */
  textos?: { key: string; label: string; ayuda?: string; opcional?: boolean; cuenta?: string }[];
}

/** Fila guardada en movimientos.lineas cuando el indicador usa «items». */
export interface ItemLinea {
  opcion?: string;
  tipo?: string;
  evidencia?: string[];
  titulo: string;
  ok?: boolean;
  numero?: number;
  /** Precios: cantidad comprada (productos que compra Logística) */
  cantidad?: number;
  /** Fecha y hora reales en que se guardó la fila (las pone el servidor) */
  registrado?: string;
  textos?: Record<string, string>;
  /** Conteo por producto */
  tabla?: { id: string; nombre: string; kardex: number; stock: number }[];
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
  items?: ItemsCaptura;
  /** Valor fijo por mes que el sistema ya sabe (p. ej. 4 inspecciones programadas) */
  fijo?: { key: string; valor: number; /** por cada opción de la lista (2 conteos por almacén) */ porOpcion?: boolean };
  /** Calificación del 1 al 5: cuántos clientes dieron cada nivel; «key» guarda el promedio */
  escala?: { key: string; niveles: { key: string; label: string; valor: number }[] };
  /** Más o menos cantidad no es bueno ni malo: sin alertas de tendencia */
  neutro?: boolean;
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
  /** Días que se publicó en cada red (opcional) */
  dias?: Record<string, number>;
}

export type EstadoRevision = "pendiente" | "validado" | "observado";
/** Validación de un registro diario por Administración */
export interface Revision {
  estado: EstadoRevision;
  motivo: string | null;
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
  /** Sin valor: es anterior a la validación */
  revision?: Revision | null;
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
  /** Negocios que lleva; null = los tres */
  negocios?: number[] | null;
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
