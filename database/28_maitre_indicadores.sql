-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 28 · MAITRE · Indicadores del área (solo Hotel Umaru)
--   1. Ticket promedio por plato de fondo : venta de platos de fondo / platos vendidos (S/)
--   2. Atención a tiempo                  : mesas atendidas a tiempo / mesas atendidas (%)
--   3. Satisfacción del cliente           : promedio de 1 a 5 de la encuesta en mesa
--   4. Tasa de reclamos                   : reclamos / clientes atendidos (%), menos es mejor
--
-- Solo agrega cuatro indicadores nuevos. No cambia ni borra nada. Seguro de ejecutar varias veces.
-- =====================================================================

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido, permite_exceso, campos, captura, orden, activo)
select a.id, v.codigo, v.nombre, v.dato, v.resultado, v.calculo::tipo_calculo, v.unidad, v.sentido, v.exceso, v.campos::jsonb, v.captura::jsonb, v.orden, true
  from areas a
 cross join (values
  ('maitre_ticket_fondo', 'Ticket promedio por plato de fondo',
   'Venta de platos de fondo y cuántos se vendieron.', 'Venta promedio por plato de fondo.',
   'ratio', 'soles', 'mayor', true,
   '[{"key":"venta_fondos","rol":"num","label":"Venta de platos de fondo","unidad":"soles"},
     {"key":"platos_fondo","rol":"den","label":"Platos de fondo vendidos","unidad":"numero"}]',
   '{"campos":[{"key":"venta_fondos","label":"Venta de platos de fondo","agrega":"suma","unidad":"soles"},
               {"key":"platos_fondo","label":"Platos de fondo vendidos","agrega":"suma","unidad":"numero"}],
     "evidencia":"opcional"}', 1),
  ('maitre_atencion_tiempo', 'Atención a tiempo',
   'Mesas atendidas y cuántas se atendieron a tiempo.', 'Porcentaje de mesas atendidas a tiempo.',
   'ratio', 'porcentaje', 'mayor', false,
   '[{"key":"mesas_a_tiempo","rol":"num","label":"Mesas atendidas a tiempo","unidad":"numero"},
     {"key":"mesas_atendidas","rol":"den","label":"Mesas atendidas","unidad":"numero"}]',
   '{"campos":[{"key":"mesas_atendidas","label":"Mesas atendidas","agrega":"suma","unidad":"numero"},
               {"key":"mesas_a_tiempo","label":"Mesas atendidas a tiempo","agrega":"suma","unidad":"numero"}],
     "evidencia":"opcional"}', 2),
  ('maitre_satisfaccion', 'Satisfacción del cliente',
   'Cuántos clientes marcaron cada respuesta en la encuesta de mesa.', 'Calificación promedio de 1 a 5.',
   'rating', 'rating', 'mayor', false,
   '[{"key":"calificacion","label":"Calificación promedio","unidad":"rating"}]',
   '{"campos":[{"key":"muy_insatisfecho","label":"1. Muy insatisfechos","agrega":"suma","unidad":"numero"},
               {"key":"insatisfecho","label":"2. Insatisfechos","agrega":"suma","unidad":"numero"},
               {"key":"neutral","label":"3. Ni satisfechos ni insatisfechos","agrega":"suma","unidad":"numero"},
               {"key":"satisfecho","label":"4. Satisfechos","agrega":"suma","unidad":"numero"},
               {"key":"muy_satisfecho","label":"5. Muy satisfechos","agrega":"suma","unidad":"numero"}],
     "escala":{"key":"calificacion","niveles":[
               {"key":"muy_insatisfecho","label":"Muy insatisfechos","valor":1},
               {"key":"insatisfecho","label":"Insatisfechos","valor":2},
               {"key":"neutral","label":"Ni satisfechos ni insatisfechos","valor":3},
               {"key":"satisfecho","label":"Satisfechos","valor":4},
               {"key":"muy_satisfecho","label":"Muy satisfechos","valor":5}]},
     "evidencia":"opcional"}', 3),
  ('maitre_reclamos', 'Tasa de reclamos',
   'Clientes atendidos en sala y reclamos recibidos.', 'Reclamos por cada 100 clientes atendidos.',
   'ratio', 'porcentaje', 'menor', false,
   '[{"key":"reclamos_sala","rol":"num","label":"Reclamos recibidos","unidad":"numero"},
     {"key":"clientes_atendidos","rol":"den","label":"Clientes atendidos","unidad":"numero"}]',
   '{"campos":[{"key":"clientes_atendidos","label":"Clientes atendidos","agrega":"suma","unidad":"numero"},
               {"key":"reclamos_sala","label":"Reclamos recibidos","agrega":"suma","unidad":"numero"}],
     "evidencia":"opcional"}', 4)
 ) as v(codigo, nombre, dato, resultado, calculo, unidad, sentido, exceso, campos, captura, orden)
 where a.slug = 'maitre'
on conflict (codigo) do nothing;

notify pgrst, 'reload schema';

-- Verificación: deben salir 4 filas
select i.orden, i.nombre, i.calculo, i.unidad, i.activo
  from indicadores i join areas a on a.id = i.area_id
 where a.slug = 'maitre' order by i.orden;
