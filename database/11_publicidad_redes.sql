-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 11 · PUBLICIDAD PAGADA POR RED
-- Cada publicidad lleva su título y el monto pagado en cada red
-- (Facebook, Instagram, TikTok); se puede pagar en una, dos o las tres.
-- El mes muestra el total gastado y el gasto de cada red.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

update indicadores set
  dato = 'Presupuesto del mes y cada publicidad: título y monto por red.',
  campos = '[{"key":"gastado","label":"Gastado","rol":"num","unidad":"soles"},
             {"key":"presupuesto","label":"Presupuesto del mes","rol":"den","unidad":"soles"},
             {"key":"gastado_facebook","label":"Facebook","unidad":"soles","extra":true,"opcional":true},
             {"key":"gastado_instagram","label":"Instagram","unidad":"soles","extra":true,"opcional":true},
             {"key":"gastado_tiktok","label":"TikTok","unidad":"soles","extra":true,"opcional":true}]',
  captura = '{"lineas":{"key":"gastado","label":"Publicidad","unidad":"soles",
                        "titulo":{"label":"Título de la publicidad","ayuda":"Ej.: Eventos nocturnos"},
                        "redes":[{"key":"facebook","label":"Facebook"},
                                 {"key":"instagram","label":"Instagram"},
                                 {"key":"tiktok","label":"TikTok"}]},
              "presupuesto":{"key":"presupuesto","label":"Presupuesto del mes"},
              "evidencia":"opcional"}'
where codigo = 'publicidad_pagada';
