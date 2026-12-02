-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 16 · LOGÍSTICA (reunión con Gerencia 02/12/2026 y MOF LOG-JLG-001)
-- Evolución de precios por producto, requerimientos a tiempo, conteo de almacenes
-- (con FIFO) y conteo de carnes. Salen «compras sustentadas» y «quiebres de stock».
-- Seguro de ejecutar varias veces: no borra datos y conserva las listas que editó el área.
-- =====================================================================

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido, campos, captura, orden)
select a.id, 'evolucion_precios', 'Evolución de los precios', 'Pon el precio actual de cada producto cuando cambie.', 'Precio de cada producto en el tiempo.', 'ratio', 'porcentaje', 'mayor',
       '[{"key":"registrados","label":"Productos con precio","rol":"num","unidad":"numero"},{"key":"productos","label":"Productos principales","rol":"den","unidad":"numero"},{"key":"subieron","label":"Subieron","unidad":"numero","extra":true,"opcional":true},{"key":"bajaron","label":"Bajaron","unidad":"numero","extra":true,"opcional":true}]', '{"items":{"label":"Producto","titulo":{"label":"Producto"},"modo":"precios","cuenta":"registrados","total":"productos","numero":{"key":"precio","label":"Precio actual","unidad":"soles"},"opciones":[],"lista":"permanente"},"evidencia":"opcional","grafico":false}', 1
from areas a where a.slug = 'logistica'
on conflict (codigo) do nothing;

update indicadores i set
  nombre = 'Evolución de los precios', dato = 'Pon el precio actual de cada producto cuando cambie.', resultado = 'Precio de cada producto en el tiempo.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = false, orden = 1, activo = true,
  campos = '[{"key":"registrados","label":"Productos con precio","rol":"num","unidad":"numero"},{"key":"productos","label":"Productos principales","rol":"den","unidad":"numero"},{"key":"subieron","label":"Subieron","unidad":"numero","extra":true,"opcional":true},{"key":"bajaron","label":"Bajaron","unidad":"numero","extra":true,"opcional":true}]',
  captura = case when i.captura->'items'->'opciones' is not null
         then jsonb_set('{"items":{"label":"Producto","titulo":{"label":"Producto"},"modo":"precios","cuenta":"registrados","total":"productos","numero":{"key":"precio","label":"Precio actual","unidad":"soles"},"opciones":[],"lista":"permanente"},"evidencia":"opcional","grafico":false}'::jsonb, '{items,opciones}', i.captura->'items'->'opciones') else '{"items":{"label":"Producto","titulo":{"label":"Producto"},"modo":"precios","cuenta":"registrados","total":"productos","numero":{"key":"precio","label":"Precio actual","unidad":"soles"},"opciones":[],"lista":"permanente"},"evidencia":"opcional","grafico":false}'::jsonb end
where i.codigo = 'evolucion_precios';

update indicadores i set
  nombre = 'Requerimientos a tiempo', dato = 'Recibidos y cumplidos en el periodo que elijas, con su captura.', resultado = 'Porcentaje de requerimientos cumplidos.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = false, orden = 2, activo = true,
  campos = '[{"key":"atendidos","label":"Requerimientos cumplidos","rol":"num","unidad":"numero"},{"key":"vencimiento","label":"Requerimientos recibidos","rol":"den","unidad":"numero"}]',
  captura = '{"campos":[{"key":"vencimiento","label":"Requerimientos recibidos","unidad":"numero","agrega":"suma"},{"key":"atendidos","label":"Requerimientos cumplidos","unidad":"numero","agrega":"suma"}],"frecuencia":"rango","evidencia":"obligatoria"}'::jsonb
where i.codigo = 'requerimientos_tiempo';

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido, campos, captura, orden)
select a.id, 'conteo_almacenes', 'Conteo de almacenes', 'Archivo de faltantes y sobrantes de cada almacén y vencidos (FIFO). Cada 15 días.', 'Porcentaje de conteos realizados.', 'ratio', 'porcentaje', 'mayor',
       '[{"key":"realizados","label":"Conteos realizados","rol":"num","unidad":"numero"},{"key":"programados","label":"Conteos programados","rol":"den","unidad":"numero"},{"key":"con_vencidos","label":"Conteos con vencidos","unidad":"numero","extra":true,"opcional":true}]', '{"items":{"label":"Conteo","titulo":{"label":"Almacén"},"opciones":[{"id":"a1","nombre":"Almacén 1","empresas":[1,2]},{"id":"a2","nombre":"Almacén 2","empresas":[1,2]},{"id":"a3","nombre":"Almacén 3","empresas":[1]}],"lista":"fija","cuenta":"realizados","sello":true,"textos":[{"key":"vencidos","label":"FIFO: productos vencidos","ayuda":"Déjalo vacío si no hubo vencidos","opcional":true,"cuenta":"con_vencidos"}],"evidencia":true,"archivo":"Faltantes y sobrantes"},"fijo":{"key":"programados","valor":2,"porOpcion":true},"evidencia":"obligatoria"}', 3
from areas a where a.slug = 'logistica'
on conflict (codigo) do nothing;

update indicadores i set
  nombre = 'Conteo de almacenes', dato = 'Archivo de faltantes y sobrantes de cada almacén y vencidos (FIFO). Cada 15 días.', resultado = 'Porcentaje de conteos realizados.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = true, orden = 3, activo = true,
  campos = '[{"key":"realizados","label":"Conteos realizados","rol":"num","unidad":"numero"},{"key":"programados","label":"Conteos programados","rol":"den","unidad":"numero"},{"key":"con_vencidos","label":"Conteos con vencidos","unidad":"numero","extra":true,"opcional":true}]',
  captura = '{"items":{"label":"Conteo","titulo":{"label":"Almacén"},"opciones":[{"id":"a1","nombre":"Almacén 1","empresas":[1,2]},{"id":"a2","nombre":"Almacén 2","empresas":[1,2]},{"id":"a3","nombre":"Almacén 3","empresas":[1]}],"lista":"fija","cuenta":"realizados","sello":true,"textos":[{"key":"vencidos","label":"FIFO: productos vencidos","ayuda":"Déjalo vacío si no hubo vencidos","opcional":true,"cuenta":"con_vencidos"}],"evidencia":true,"archivo":"Faltantes y sobrantes"},"fijo":{"key":"programados","valor":2,"porOpcion":true},"evidencia":"obligatoria"}'::jsonb
where i.codigo = 'conteo_almacenes';

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido, campos, captura, orden)
select a.id, 'conteo_carnes', 'Conteo de carnes (Kardex)', 'Conteo semanal de carnes: Kardex y stock actual; la diferencia sale sola. Con su archivo.', 'Porcentaje de conteos realizados.', 'ratio', 'porcentaje', 'mayor',
       '[{"key":"realizados","label":"Conteos realizados","rol":"num","unidad":"numero"},{"key":"programados","label":"Conteos programados","rol":"den","unidad":"numero"},{"key":"con_vencidos","label":"Conteos con vencidos","unidad":"numero","extra":true,"opcional":true}]', '{"items":{"label":"Conteo","titulo":{"label":"Carnes"},"tabla":[{"id":"cuyes","nombre":"CUYES"},{"id":"chicharron","nombre":"CHICHARRÓN"},{"id":"asado","nombre":"ASADO"},{"id":"chuleta","nombre":"CHULETA"},{"id":"trucha","nombre":"TRUCHA"},{"id":"ceviche","nombre":"CEVICHE"},{"id":"filete","nombre":"FILETE"},{"id":"pollo","nombre":"POLLO"},{"id":"milanesa","nombre":"MILANESA"},{"id":"lomo","nombre":"LOMO"}],"cuenta":"realizados","sello":true,"textos":[{"key":"vencidos","label":"FIFO: productos vencidos","ayuda":"Déjalo vacío si no hubo vencidos","opcional":true,"cuenta":"con_vencidos"}],"evidencia":true,"archivo":"Faltantes y sobrantes"},"fijo":{"key":"programados","valor":4},"evidencia":"obligatoria"}', 4
from areas a where a.slug = 'logistica'
on conflict (codigo) do nothing;

update indicadores i set
  nombre = 'Conteo de carnes (Kardex)', dato = 'Conteo semanal de carnes: Kardex y stock actual; la diferencia sale sola. Con su archivo.', resultado = 'Porcentaje de conteos realizados.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = true, orden = 4, activo = true,
  campos = '[{"key":"realizados","label":"Conteos realizados","rol":"num","unidad":"numero"},{"key":"programados","label":"Conteos programados","rol":"den","unidad":"numero"},{"key":"con_vencidos","label":"Conteos con vencidos","unidad":"numero","extra":true,"opcional":true}]',
  captura = '{"items":{"label":"Conteo","titulo":{"label":"Carnes"},"tabla":[{"id":"cuyes","nombre":"CUYES"},{"id":"chicharron","nombre":"CHICHARRÓN"},{"id":"asado","nombre":"ASADO"},{"id":"chuleta","nombre":"CHULETA"},{"id":"trucha","nombre":"TRUCHA"},{"id":"ceviche","nombre":"CEVICHE"},{"id":"filete","nombre":"FILETE"},{"id":"pollo","nombre":"POLLO"},{"id":"milanesa","nombre":"MILANESA"},{"id":"lomo","nombre":"LOMO"}],"cuenta":"realizados","sello":true,"textos":[{"key":"vencidos","label":"FIFO: productos vencidos","ayuda":"Déjalo vacío si no hubo vencidos","opcional":true,"cuenta":"con_vencidos"}],"evidencia":true,"archivo":"Faltantes y sobrantes"},"fijo":{"key":"programados","valor":4},"evidencia":"obligatoria"}'::jsonb
where i.codigo = 'conteo_carnes';

update indicadores set activo = false where codigo in ('compras_sustentadas', 'quiebres_stock');
