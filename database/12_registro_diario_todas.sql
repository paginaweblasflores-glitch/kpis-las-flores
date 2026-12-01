-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 12 · REGISTRO DIARIO PARA TODAS LAS ÁREAS
-- Sistemas, Inocuidad, Producción, Contabilidad, Administración, Logística
-- y Chef ejecutivo pasan al mismo formato que Ventas y Marketing: registran
-- cada indicador por fecha, con su propio botón Guardar; el mes se arma solo
-- (se suman los registros del mes). Los indicadores se ajustarán en la
-- próxima reunión con Gerencia.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

update areas set modo = 'diario' where slug in ('sistemas', 'inocuidad', 'produccion', 'contabilidad', 'administracion', 'logistica', 'chef');

update indicadores set captura = '{"campos":[{"key":"abiertos","label":"Casos nuevos","unidad":"numero","agrega":"suma"},{"key":"resueltos","label":"Casos resueltos","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'incidencias';

update indicadores set captura = '{"campos":[{"key":"planificadas","label":"Tareas planificadas","unidad":"numero","agrega":"suma"},{"key":"finalizadas","label":"Tareas finalizadas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'entregables';

update indicadores set captura = '{"campos":[{"key":"valor","label":"Mejoras o módulos publicados","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'nuevas_funciones';

update indicadores set captura = '{"campos":[{"key":"programadas","label":"Inspecciones programadas","unidad":"numero","agrega":"suma"},{"key":"realizadas","label":"Inspecciones realizadas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'inspecciones';

update indicadores set captura = '{"campos":[{"key":"revisados","label":"Registros revisados (BPM y PHS)","unidad":"numero","agrega":"suma"},{"key":"conformes","label":"Registros conformes","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'registros_conformes';

update indicadores set captura = '{"campos":[{"key":"abiertos","label":"No conformidades detectadas","unidad":"numero","agrega":"suma"},{"key":"resueltos","label":"No conformidades cerradas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'hallazgos';

update indicadores set captura = '{"campos":[{"key":"previstas","label":"Sesiones previstas","unidad":"numero","agrega":"suma"},{"key":"ejecutadas","label":"Sesiones ejecutadas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'capacitaciones_inocuidad';

update indicadores set captura = '{"campos":[{"key":"valor","label":"Mermas valorizadas al costo","unidad":"soles","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'mermas';

update indicadores set captura = '{"campos":[{"key":"valor","label":"Platos o porciones terminadas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'platos_producidos';

update indicadores set captura = '{"campos":[{"key":"valor","label":"Gastos operativos","unidad":"soles","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'gastos_operativos';

update indicadores set captura = '{"campos":[{"key":"exigibles","label":"Declaraciones exigibles","unidad":"numero","agrega":"suma"},{"key":"presentadas","label":"Presentadas dentro de plazo","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'obligaciones';

update indicadores set captura = '{"campos":[{"key":"valor","label":"Planilla y cargas","unidad":"soles","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'costo_personal';

update indicadores set captura = '{"campos":[{"key":"acordadas","label":"Acciones acordadas","unidad":"numero","agrega":"suma"},{"key":"cerradas","label":"Acciones cerradas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'acciones_mejora';

update indicadores set captura = '{"campos":[{"key":"abiertos","label":"Reclamos recibidos","unidad":"numero","agrega":"suma"},{"key":"resueltos","label":"Reclamos resueltos","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'reclamos';

update indicadores set captura = '{"campos":[{"key":"valor","label":"Compras con comprobante válido","unidad":"soles","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'compras_sustentadas';

update indicadores set captura = '{"campos":[{"key":"vencimiento","label":"Requerimientos con vencimiento","unidad":"numero","agrega":"suma"},{"key":"atendidos","label":"Atendidos dentro de plazo","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'requerimientos_tiempo';

update indicadores set captura = '{"campos":[{"key":"valor","label":"Faltantes que afectaron la operación","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'quiebres_stock';

update indicadores set captura = '{"campos":[{"key":"previstas","label":"Recetas o fichas previstas","unidad":"numero","agrega":"suma"},{"key":"aprobadas","label":"Recetas o fichas aprobadas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'recetas_estandarizadas';

update indicadores set captura = '{"campos":[{"key":"muestreados","label":"Platos muestreados","unidad":"numero","agrega":"suma"},{"key":"conformes","label":"Platos conformes con el estándar","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'controles_calidad';

update indicadores set captura = '{"campos":[{"key":"previstas","label":"Sesiones previstas","unidad":"numero","agrega":"suma"},{"key":"ejecutadas","label":"Sesiones ejecutadas","unidad":"numero","agrega":"suma"}],"evidencia":"obligatoria"}'
where codigo = 'capacitacion_cocina';
