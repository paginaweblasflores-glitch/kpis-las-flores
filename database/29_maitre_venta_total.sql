-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 29 · MAITRE · Indicador «Venta total» (solo Hotel Umaru)
-- Va primero en la lista (orden 0); los otros cuatro indicadores quedan detrás, sin cambios.
--
-- Solo agrega un indicador nuevo. No cambia ni borra nada. Seguro de ejecutar varias veces.
-- =====================================================================

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido, permite_exceso, campos, captura, orden, activo)
select a.id, 'maitre_venta_total', 'Venta total', 'Venta total del día.', 'Venta por día, total del mes y tendencia.',
       'valor', 'soles', 'mayor', false,
       '[{"key":"valor","label":"Venta total","unidad":"soles"}]'::jsonb,
       '{"campos":[{"key":"valor","label":"Venta total del día","agrega":"suma","unidad":"soles"}],"evidencia":"opcional"}'::jsonb,
       0, true
  from areas a
 where a.slug = 'maitre'
on conflict (codigo) do nothing;

notify pgrst, 'reload schema';

-- Verificación: deben salir 5 filas, «Venta total» primero
select i.orden, i.nombre, i.unidad, i.activo
  from indicadores i join areas a on a.id = i.area_id
 where a.slug = 'maitre' order by i.orden;
