-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 13 · PERIODO ELEGIDO (LlamaFood)
-- LlamaFood ya no es por semana fija: el responsable elige desde qué día
-- hasta qué día es su reporte (p. ej. del 1 al 15 de noviembre).
-- «fecha» es el día de inicio y «fecha_hasta» el día final.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

alter table movimientos add column if not exists fecha_hasta date;
alter table movimientos drop constraint if exists movimientos_periodo_check;
alter table movimientos add constraint movimientos_periodo_check check (fecha_hasta is null or fecha_hasta >= fecha);

update indicadores set
  dato = 'Venta, pedidos, errores y calificación del periodo elegido.',
  resultado = 'Venta por periodo y tendencia.',
  captura = '{"campos":[{"key":"valor","label":"Venta del periodo","unidad":"soles","agrega":"suma"},
                        {"key":"pedidos","label":"Pedidos","unidad":"numero","agrega":"suma"},
                        {"key":"errores","label":"Errores","unidad":"numero","agrega":"suma"},
                        {"key":"calificacion","label":"Calificación (sobre 5)","unidad":"rating","agrega":"ultimo"}],
              "evidencia":"opcional","frecuencia":"rango"}'
where codigo = 'yama_food';
