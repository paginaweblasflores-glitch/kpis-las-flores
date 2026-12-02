-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 15 · SISTEMAS E INOCUIDAD (reuniones con Gerencia 01/12 y 02/12/2026)
-- Sistemas: tareas atendidas (reemplaza «nuevas funciones»); «entregables» lo
-- reemplaza el cronograma de proyectos (script 14).
-- Inocuidad: registros cualitativos, 4 inspecciones al mes ya programadas, listas
-- propias, plan de capacitaciones y cronograma de vencimientos.
-- Seguro de ejecutar varias veces: no borra datos y conserva las listas que editó el área.
-- =====================================================================

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido, campos, captura, orden)
select a.id, 'tareas_atendidas', 'Tareas atendidas', 'Lo que reporta cada área y si se solucionó, con evidencia.', 'Porcentaje de tareas solucionadas.', 'ratio', 'porcentaje', 'mayor',
       '[{"key":"solucionadas","label":"Tareas solucionadas","rol":"num","unidad":"numero"},{"key":"reportadas","label":"Tareas reportadas","rol":"den","unidad":"numero"}]', '{"items":{"label":"Tarea","titulo":{"label":"¿Qué reportó el área?","ayuda":"Ej.: Ventas reporta que no imprime la ticketera","largo":true},"cuenta":"reportadas","estado":{"key":"solucionadas","label":"¿Se solucionó?"}},"evidencia":"obligatoria"}', 2
from areas a where a.slug = 'sistemas'
on conflict (codigo) do nothing;

update indicadores i set
  nombre = 'Tareas atendidas', dato = 'Lo que reporta cada área y si se solucionó, con evidencia.', resultado = 'Porcentaje de tareas solucionadas.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = false, orden = 2, activo = true,
  campos = '[{"key":"solucionadas","label":"Tareas solucionadas","rol":"num","unidad":"numero"},{"key":"reportadas","label":"Tareas reportadas","rol":"den","unidad":"numero"}]',
  captura = '{"items":{"label":"Tarea","titulo":{"label":"¿Qué reportó el área?","ayuda":"Ej.: Ventas reporta que no imprime la ticketera","largo":true},"cuenta":"reportadas","estado":{"key":"solucionadas","label":"¿Se solucionó?"}},"evidencia":"obligatoria"}'::jsonb
where i.codigo = 'tareas_atendidas';

update indicadores i set
  nombre = 'Inspecciones', dato = 'Cada inspección realizada. Programadas: 4 al mes.', resultado = 'Porcentaje de inspecciones realizadas.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = true, orden = 1, activo = true,
  campos = '[{"key":"realizadas","label":"Inspecciones realizadas","rol":"num","unidad":"numero"},{"key":"programadas","label":"Inspecciones programadas","rol":"den","unidad":"numero"}]',
  captura = '{"items":{"label":"Inspección","titulo":{"label":"¿Qué se inspeccionó?","ayuda":"Ej.: Lavado de manos"},"cuenta":"realizadas"},"fijo":{"key":"programadas","valor":4},"evidencia":"opcional"}'::jsonb
where i.codigo = 'inspecciones';

update indicadores i set
  nombre = 'Registros conformes', dato = 'Registro BPM o PHS llenado, si está conforme y su foto.', resultado = 'Porcentaje de registros conformes.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = false, orden = 2, activo = true,
  campos = '[{"key":"conformes","label":"Registros conformes","rol":"num","unidad":"numero"},{"key":"revisados","label":"Registros revisados","rol":"den","unidad":"numero"}]',
  captura = case when i.captura->'items'->'opciones' is not null
         then jsonb_set('{"items":{"label":"Registro","titulo":{"label":"Registro (BPM o PHS)"},"opciones":[],"cuenta":"revisados","estado":{"key":"conformes","label":"¿Conforme?"}},"evidencia":"obligatoria"}'::jsonb, '{items,opciones}', i.captura->'items'->'opciones') else '{"items":{"label":"Registro","titulo":{"label":"Registro (BPM o PHS)"},"opciones":[],"cuenta":"revisados","estado":{"key":"conformes","label":"¿Conforme?"}},"evidencia":"obligatoria"}'::jsonb end
where i.codigo = 'registros_conformes';

update indicadores i set
  nombre = 'Hallazgos', dato = 'Comentario de cada inspección o hallazgo, con su documento.', resultado = 'Hallazgos registrados.',
  calculo = 'valor', unidad = 'numero', permite_exceso = false, orden = 3, activo = true,
  campos = '[{"key":"valor","label":"Hallazgos","unidad":"numero"}]',
  captura = '{"items":{"label":"Hallazgo","titulo":{"label":"Comentario","ayuda":"Qué pasó, quién inspeccionó y qué resultado dio","largo":true},"cuenta":"valor"},"neutro":true,"evidencia":"opcional"}'::jsonb
where i.codigo = 'hallazgos';

update indicadores i set
  nombre = 'Capacitaciones', dato = 'Capacitación del plan, participantes y lista firmada.', resultado = 'Avance del plan anual de capacitaciones.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = false, orden = 4, activo = true,
  campos = '[{"key":"ejecutadas","label":"Capacitaciones del plan hechas","rol":"num","unidad":"numero"},{"key":"previstas","label":"Capacitaciones del plan","rol":"den","unidad":"numero"},{"key":"participantes","label":"Participantes","unidad":"numero","extra":true,"opcional":true}]',
  captura = case when i.captura->'items'->'opciones' is not null
         then jsonb_set('{"items":{"label":"Capacitación","titulo":{"label":"Capacitación"},"opciones":[],"modo":"plan","cuenta":"ejecutadas","total":"previstas","estado":{"key":"conformes","label":"¿Conforme?"},"numero":{"key":"participantes","label":"Participantes"}},"evidencia":"obligatoria","grafico":false}'::jsonb, '{items,opciones}', i.captura->'items'->'opciones') else '{"items":{"label":"Capacitación","titulo":{"label":"Capacitación"},"opciones":[],"modo":"plan","cuenta":"ejecutadas","total":"previstas","estado":{"key":"conformes","label":"¿Conforme?"},"numero":{"key":"participantes","label":"Participantes"}},"evidencia":"obligatoria","grafico":false}'::jsonb end
where i.codigo = 'capacitaciones_inocuidad';

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido, campos, captura, orden)
select a.id, 'vencimientos', 'Cronograma de vencimientos', 'Elige en el calendario la fecha de la renovación y qué se renovó.', 'Certificados y servicios vigentes.', 'ratio', 'porcentaje', 'mayor',
       '[{"key":"vigentes","label":"Vigentes","rol":"num","unidad":"numero"},{"key":"controlados","label":"En control","rol":"den","unidad":"numero"}]', '{"items":{"label":"Renovación","titulo":{"label":"¿Qué se renovó?"},"modo":"vencimientos","cuenta":"vigentes","total":"controlados","opciones":[{"id":"itse","nombre":"Certificado ITSE (Defensa Civil)","meses":24},{"id":"fumigacion","nombre":"Fumigación","meses":6},{"id":"salud","nombre":"Certificados de salud del personal","meses":6},{"id":"extintores","nombre":"Extintores","meses":12},{"id":"auxilios","nombre":"Capacitación de primeros auxilios","meses":12}]},"evidencia":"opcional","grafico":false}', 5
from areas a where a.slug = 'inocuidad'
on conflict (codigo) do nothing;

update indicadores i set
  nombre = 'Cronograma de vencimientos', dato = 'Elige en el calendario la fecha de la renovación y qué se renovó.', resultado = 'Certificados y servicios vigentes.',
  calculo = 'ratio', unidad = 'porcentaje', permite_exceso = false, orden = 5, activo = true,
  campos = '[{"key":"vigentes","label":"Vigentes","rol":"num","unidad":"numero"},{"key":"controlados","label":"En control","rol":"den","unidad":"numero"}]',
  captura = case when i.captura->'items'->'opciones' is not null
         then jsonb_set('{"items":{"label":"Renovación","titulo":{"label":"¿Qué se renovó?"},"modo":"vencimientos","cuenta":"vigentes","total":"controlados","opciones":[{"id":"itse","nombre":"Certificado ITSE (Defensa Civil)","meses":24},{"id":"fumigacion","nombre":"Fumigación","meses":6},{"id":"salud","nombre":"Certificados de salud del personal","meses":6},{"id":"extintores","nombre":"Extintores","meses":12},{"id":"auxilios","nombre":"Capacitación de primeros auxilios","meses":12}]},"evidencia":"opcional","grafico":false}'::jsonb, '{items,opciones}', i.captura->'items'->'opciones') else '{"items":{"label":"Renovación","titulo":{"label":"¿Qué se renovó?"},"modo":"vencimientos","cuenta":"vigentes","total":"controlados","opciones":[{"id":"itse","nombre":"Certificado ITSE (Defensa Civil)","meses":24},{"id":"fumigacion","nombre":"Fumigación","meses":6},{"id":"salud","nombre":"Certificados de salud del personal","meses":6},{"id":"extintores","nombre":"Extintores","meses":12},{"id":"auxilios","nombre":"Capacitación de primeros auxilios","meses":12}]},"evidencia":"opcional","grafico":false}'::jsonb end
where i.codigo = 'vencimientos';

update indicadores set activo = false where codigo in ('entregables', 'nuevas_funciones');
