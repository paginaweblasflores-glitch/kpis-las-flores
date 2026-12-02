-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 17 · SATISFACCIÓN POSTVENTA CON ESCALA DEL 1 AL 5
-- Se anota cuántos clientes calificaron cada nivel (1. Muy malo ... 5. Excelente);
-- el resultado es el promedio. Deliveries, llamados y contactados quedan como datos.
-- Seguro de ejecutar varias veces; no borra registros.
-- =====================================================================

update indicadores set
  dato = 'Cuántos clientes calificaron 1. Muy malo, 2. Malo, 3. Regular, 4. Bueno o 5. Excelente.',
  resultado = 'Calificación promedio de 1 a 5.',
  calculo = 'rating', unidad = 'rating',
  campos = '[{"key":"calificacion","label":"Calificación promedio","unidad":"rating"},{"key":"deliveries","label":"Deliveries","unidad":"numero","extra":true,"opcional":true},{"key":"llamadas","label":"Clientes llamados","unidad":"numero","extra":true,"opcional":true},{"key":"clientes_contactados","label":"Clientes contactados","unidad":"numero","extra":true,"opcional":true}]',
  captura = '{"campos":[{"key":"muy_malo","label":"1. Muy malo","unidad":"numero","agrega":"suma"},{"key":"malo","label":"2. Malo","unidad":"numero","agrega":"suma"},{"key":"regular","label":"3. Regular","unidad":"numero","agrega":"suma"},{"key":"bueno","label":"4. Bueno","unidad":"numero","agrega":"suma"},{"key":"excelente","label":"5. Excelente","unidad":"numero","agrega":"suma"},{"key":"deliveries","label":"Deliveries","unidad":"numero","agrega":"suma","opcional":true},{"key":"llamadas","label":"Clientes llamados","unidad":"numero","agrega":"suma","opcional":true},{"key":"clientes_contactados","label":"Clientes contactados","unidad":"numero","agrega":"suma","opcional":true}],"escala":{"key":"calificacion","niveles":[{"key":"muy_malo","label":"Muy malo","valor":1},{"key":"malo","label":"Malo","valor":2},{"key":"regular","label":"Regular","valor":3},{"key":"bueno","label":"Bueno","valor":4},{"key":"excelente","label":"Excelente","valor":5}]},"evidencia":"opcional"}'::jsonb
where codigo = 'satisfaccion_postventa';

update metas set meta = 4, tolerancia = 0.5
where indicador_id = (select id from indicadores where codigo = 'satisfaccion_postventa') and empresa_id is null;
