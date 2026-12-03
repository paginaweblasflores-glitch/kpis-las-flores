-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 20 · DÍAS DE SEGUIMIENTO DE SEGUIDORES POR RED
-- =====================================================================

update indicadores set
  campos = '[{"key":"facebook","label":"Facebook","unidad":"numero"},
             {"key":"instagram","label":"Instagram","unidad":"numero"},
             {"key":"tiktok","label":"TikTok","unidad":"numero"},
             {"key":"dias_facebook","label":"Días de publicidad","unidad":"numero","extra":true,"opcional":true},
             {"key":"dias_instagram","label":"Días de publicidad","unidad":"numero","extra":true,"opcional":true},
             {"key":"dias_tiktok","label":"Días de publicidad","unidad":"numero","extra":true,"opcional":true}]',
  captura = '{"campos":[{"key":"facebook","label":"Facebook","unidad":"numero","agrega":"ultimo"},
                        {"key":"instagram","label":"Instagram","unidad":"numero","agrega":"ultimo"},
                        {"key":"tiktok","label":"TikTok","unidad":"numero","agrega":"ultimo"},
                        {"key":"dias_facebook","label":"Días de publicidad","unidad":"numero","agrega":"ultimo","opcional":true},
                        {"key":"dias_instagram","label":"Días de publicidad","unidad":"numero","agrega":"ultimo","opcional":true},
                        {"key":"dias_tiktok","label":"Días de publicidad","unidad":"numero","agrega":"ultimo","opcional":true}],
              "evidencia":"obligatoria"}'
where codigo = 'seguidores_redes';
