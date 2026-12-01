-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 02 · DATOS INICIALES: empresas, áreas, indicadores, metas y usuarios
-- =====================================================================

-- ---------------------------------------------------------------------
-- Empresas
-- ---------------------------------------------------------------------
insert into empresas (slug, nombre, razon_social, ruc, color, logo, logo_claro, icono, orden) values
  ('las-flores', 'Restaurante Las Flores', 'CORPORACIÓN LAS FLORES S.A.C.', '20494980801', '#B3122E',
   '/logos/las-flores-black.png', '/logos/las-flores-white.png', '/logos/flores-icon.png', 1),
  ('umaru',      'Hotel Umaru',            'CORPORACIÓN LAS FLORES S.A.C.', null, '#A0561C',
   '/logos/umaru-color.png', '/logos/umaru-white.png', '/logos/umaru-icon.png', 2),
  ('mamina',     'Restobar Mamina',        'CORPORACIÓN LAS FLORES S.A.C.', null, '#5B2333',
   '/logos/mamina-color.png', '/logos/mamina-white.png', '/logos/mamina-icon-color.png', 3);

-- ---------------------------------------------------------------------
-- Áreas
-- ---------------------------------------------------------------------
insert into areas (slug, nombre, descripcion, icono, orden) values
  ('ventas',         'Ventas',         'Ventas, clientes, proformas y convenios corporativos', 'trending-up',   1),
  ('marketing',      'Marketing',      'Redes, web, reputación y publicidad pagada',     'megaphone',     2),
  ('sistemas',       'Sistemas',       'Soporte, entregables y desarrollo',              'cpu',           3),
  ('inocuidad',      'Inocuidad',      'Inspecciones, BPM/PHS, hallazgos y capacitación','shield-check',  4),
  ('produccion',     'Producción',     'Mermas y volumen de producción',                 'cooking-pot',   5),
  ('contabilidad',   'Contabilidad',   'Gastos operativos y obligaciones tributarias',   'calculator',    6),
  ('administracion', 'Administración', 'Personal, mejora continua y reclamos',           'briefcase',     7),
  ('logistica',      'Logística',      'Compras, requerimientos y abastecimiento',       'truck',         8),
  ('chef',           'Chef ejecutivo', 'Estandarización, calidad y capacitación',        'chef-hat',      9);

-- ---------------------------------------------------------------------
-- Indicadores (bloques de captura). Fuente: Propuesta Sistema KPIs V.03
-- y reunión con Gerencia (publicidad pagada de Marketing).
-- ---------------------------------------------------------------------
insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido,
                         acumulado_anual, permite_exceso, referencia_codigo, referencia_etiqueta, campos, orden)
select a.id, v.codigo, v.nombre, v.dato, v.resultado, v.calculo::tipo_calculo, v.unidad, v.sentido,
       v.acumulado, v.exceso, v.ref, v.ref_label, v.campos::jsonb, v.orden
from (values
  -- VENTAS ------------------------------------------------------------
  ('ventas', 'ventas_generadas', 'Ventas generadas',
   'Importe vendido del mes (S/). Registrar con el mismo criterio de descuentos y devoluciones.',
   'Variación en S/ y porcentaje respecto al mes anterior.',
   'valor', 'soles', 'mayor', false, false, null, null,
   '[{"key":"valor","label":"Importe vendido del mes","unidad":"soles","ayuda":"Mismo criterio de descuentos y devoluciones cada mes."}]', 1),
  ('ventas', 'clientes_crm', 'Base de clientes CRM',
   'Total de contactos válidos y únicos al cierre del mes.',
   'Incremento neto y crecimiento porcentual mensual.',
   'valor', 'numero', 'mayor', false, false, null, null,
   '[{"key":"valor","label":"Contactos válidos y únicos al cierre","unidad":"numero"}]', 2),
  ('ventas', 'convenios', 'Convenios firmados',
   'Cantidad de convenios corporativos firmados y vigentes desde el mes reportado.',
   'Comparación mensual y acumulado anual.',
   'valor', 'numero', 'mayor', true, false, null, null,
   '[{"key":"valor","label":"Convenios corporativos firmados en el mes","unidad":"numero"}]', 3),
  ('ventas', 'satisfaccion_postventa', 'Satisfacción postventa',
   'Encuestas positivas y encuestas respondidas; separar delivery cuando corresponda.',
   'Porcentaje de satisfacción y evolución.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"pos_salon","label":"Encuestas positivas","rol":"num","grupo":"Salón","unidad":"numero"},
     {"key":"resp_salon","label":"Encuestas respondidas","rol":"den","grupo":"Salón","unidad":"numero"},
     {"key":"pos_delivery","label":"Encuestas positivas","rol":"num","grupo":"Delivery","unidad":"numero","opcional":true},
     {"key":"resp_delivery","label":"Encuestas respondidas","rol":"den","grupo":"Delivery","unidad":"numero","opcional":true}]', 4),
  ('ventas', 'proformas', 'Proformas',
   'Proformas realizadas.',
   'Porcentaje de conversión de proformas.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"concretadas","label":"Proformas concretadas","rol":"num","unidad":"numero"},
     {"key":"enviadas","label":"Proformas enviadas","rol":"den","unidad":"numero"}]', 5),

  -- MARKETING ---------------------------------------------------------
  ('marketing', 'seguidores_redes', 'Seguidores en redes',
   'Total de seguidores al cierre del mes por Facebook, Instagram y TikTok, por marca.',
   'Seguidores ganados y tasa de crecimiento por red.',
   'valor', 'numero', 'mayor', false, false, null, null,
   '[{"key":"facebook","label":"Facebook","unidad":"numero"},
     {"key":"instagram","label":"Instagram","unidad":"numero"},
     {"key":"tiktok","label":"TikTok","unidad":"numero"}]', 1),
  ('marketing', 'visitas_web', 'Visitas a la página web',
   'Total de sesiones mensuales del sitio web de cada marca.',
   'Variación y gráfico mensual de visitas.',
   'valor', 'numero', 'mayor', false, false, null, null,
   '[{"key":"valor","label":"Sesiones del mes","unidad":"numero"}]', 2),
  ('marketing', 'tripadvisor', 'TripAdvisor',
   'Calificación (sobre 5) y posición en la categoría y ciudad correspondiente.',
   'Evolución de calificación y posición mes a mes.',
   'rating', 'rating', 'mayor', false, false, null, null,
   '[{"key":"calificacion","label":"Calificación (sobre 5)","rol":"calificacion","unidad":"rating"},
     {"key":"posicion","label":"Posición en el ranking","rol":"posicion","unidad":"posicion"},
     {"key":"total","label":"Total de locales en la categoría","rol":"total","unidad":"numero","opcional":true}]', 3),
  ('marketing', 'publicidad_pagada', 'Publicidad pagada',
   'Presupuesto de publicidad pagada del mes y monto ejecutado (S/).',
   'Porcentaje del presupuesto ejecutado.',
   'ratio', 'porcentaje', 'menor', false, true, null, null,
   '[{"key":"gastado","label":"Monto ejecutado","rol":"num","unidad":"soles"},
     {"key":"presupuesto","label":"Presupuesto del mes","rol":"den","unidad":"soles"}]', 4),

  -- SISTEMAS ----------------------------------------------------------
  ('sistemas', 'incidencias', 'Incidencias atendidas',
   'Casos abiertos en el mes y casos resueltos en el mes; mantener saldo pendiente.',
   'Atenciones, saldo pendiente y evolución de resolución.',
   'saldo', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"abiertos","label":"Casos abiertos en el mes","rol":"abiertos","unidad":"numero"},
     {"key":"resueltos","label":"Casos resueltos en el mes","rol":"resueltos","unidad":"numero"}]', 1),
  ('sistemas', 'entregables', 'Entregables del mes',
   'Tareas tecnológicas planificadas y tareas finalizadas.',
   'Porcentaje de cumplimiento del plan.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"finalizadas","label":"Tareas finalizadas","rol":"num","unidad":"numero"},
     {"key":"planificadas","label":"Tareas planificadas","rol":"den","unidad":"numero"}]', 2),
  ('sistemas', 'nuevas_funciones', 'Nuevas funciones publicadas',
   'Cantidad de mejoras o módulos desplegados y aceptados.',
   'Evolución de entregables funcionales.',
   'valor', 'numero', 'mayor', true, false, null, null,
   '[{"key":"valor","label":"Mejoras o módulos desplegados y aceptados","unidad":"numero"}]', 3),

  -- INOCUIDAD ---------------------------------------------------------
  ('inocuidad', 'inspecciones', 'Inspecciones',
   'Inspecciones programadas y realizadas en el mes.',
   'Porcentaje de cumplimiento.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"realizadas","label":"Inspecciones realizadas","rol":"num","unidad":"numero"},
     {"key":"programadas","label":"Inspecciones programadas","rol":"den","unidad":"numero"}]', 1),
  ('inocuidad', 'registros_conformes', 'Registros conformes',
   'Registros de BPM y PHS revisados y conformes.',
   'Porcentaje de conformidad documental.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"conformes","label":"Registros conformes","rol":"num","unidad":"numero"},
     {"key":"revisados","label":"Registros revisados (BPM y PHS)","rol":"den","unidad":"numero"}]', 2),
  ('inocuidad', 'hallazgos', 'Hallazgos',
   'No conformidades detectadas y cerradas durante el mes, con saldos pendientes.',
   'Evolución de hallazgos y pendientes.',
   'saldo', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"abiertos","label":"No conformidades detectadas","rol":"abiertos","unidad":"numero"},
     {"key":"resueltos","label":"No conformidades cerradas","rol":"resueltos","unidad":"numero"}]', 3),
  ('inocuidad', 'capacitaciones_inocuidad', 'Capacitaciones',
   'Sesiones de inocuidad previstas y ejecutadas.',
   'Cumplimiento del plan.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"ejecutadas","label":"Sesiones ejecutadas","rol":"num","unidad":"numero"},
     {"key":"previstas","label":"Sesiones previstas","rol":"den","unidad":"numero"}]', 4),

  -- PRODUCCIÓN --------------------------------------------------------
  ('produccion', 'mermas', 'Mermas valorizadas',
   'Monto de mermas del mes, valorizadas al costo (S/).',
   'Variación mensual y porcentaje sobre insumos.',
   'valor', 'soles', 'menor', false, false, 'compras_sustentadas', 'sobre insumos comprados',
   '[{"key":"valor","label":"Mermas valorizadas al costo","unidad":"soles"}]', 1),
  ('produccion', 'platos_producidos', 'Platos producidos',
   'Número de platos o porciones terminadas durante el mes.',
   'Evolución mensual del volumen.',
   'valor', 'numero', 'mayor', false, false, null, null,
   '[{"key":"valor","label":"Platos o porciones terminadas","unidad":"numero"}]', 2),

  -- CONTABILIDAD ------------------------------------------------------
  ('contabilidad', 'gastos_operativos', 'Gastos operativos',
   'Importe mensual de gastos operativos (S/) sin duplicar producción ni planilla.',
   'Variación mensual de gastos y aporte al resultado.',
   'valor', 'soles', 'menor', false, false, 'ventas_generadas', 'sobre ventas',
   '[{"key":"valor","label":"Gastos operativos del mes","unidad":"soles","ayuda":"Sin duplicar producción ni planilla."}]', 1),
  ('contabilidad', 'obligaciones', 'Obligaciones declaradas',
   'Declaraciones exigibles y presentadas dentro de plazo.',
   'Porcentaje de cumplimiento de obligaciones.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"presentadas","label":"Presentadas dentro de plazo","rol":"num","unidad":"numero"},
     {"key":"exigibles","label":"Declaraciones exigibles","rol":"den","unidad":"numero"}]', 2),

  -- ADMINISTRACIÓN ----------------------------------------------------
  ('administracion', 'costo_personal', 'Costo de personal',
   'Monto total de planilla y cargas del mes por marca (S/).',
   'Porcentaje del costo laboral sobre las ventas.',
   'valor', 'soles', 'menor', false, false, 'ventas_generadas', 'sobre ventas',
   '[{"key":"valor","label":"Planilla y cargas del mes","unidad":"soles"}]', 1),
  ('administracion', 'acciones_mejora', 'Acciones de mejora',
   'Acciones acordadas y acciones cerradas en el mes.',
   'Porcentaje de cumplimiento de compromisos.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"cerradas","label":"Acciones cerradas","rol":"num","unidad":"numero"},
     {"key":"acordadas","label":"Acciones acordadas","rol":"den","unidad":"numero"}]', 2),
  ('administracion', 'reclamos', 'Reclamos operativos',
   'Reclamos recibidos y reclamos resueltos durante el mes.',
   'Pendientes y evolución de cierre.',
   'saldo', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"abiertos","label":"Reclamos recibidos","rol":"abiertos","unidad":"numero"},
     {"key":"resueltos","label":"Reclamos resueltos","rol":"resueltos","unidad":"numero"}]', 3),

  -- LOGÍSTICA ---------------------------------------------------------
  ('logistica', 'compras_sustentadas', 'Evolución de los precios',
   'Monto de compras recibidas con comprobante válido (S/).',
   'Evolución de compras sustentadas.',
   'valor', 'soles', 'menor', false, false, null, null,
   '[{"key":"valor","label":"Compras recibidas con comprobante válido","unidad":"soles"}]', 1),
  ('logistica', 'requerimientos_tiempo', 'Requerimientos a tiempo',
   'Requerimientos con vencimiento en el mes y atendidos dentro de plazo.',
   'Porcentaje de atención oportuna.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"atendidos","label":"Atendidos dentro de plazo","rol":"num","unidad":"numero"},
     {"key":"vencimiento","label":"Requerimientos con vencimiento en el mes","rol":"den","unidad":"numero"}]', 2),
  ('logistica', 'quiebres_stock', 'Quiebres de stock',
   'Número de faltantes que afectaron la operación.',
   'Tendencia de faltantes en almacenes.',
   'valor', 'numero', 'menor', false, false, null, null,
   '[{"key":"valor","label":"Faltantes que afectaron la operación","unidad":"numero"}]', 3),

  -- CHEF EJECUTIVO ----------------------------------------------------
  ('chef', 'recetas_estandarizadas', 'Recetas estandarizadas',
   'Recetas o fichas técnicas previstas y aprobadas.',
   'Porcentaje de estandarización cumplida.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"aprobadas","label":"Recetas o fichas aprobadas","rol":"num","unidad":"numero"},
     {"key":"previstas","label":"Recetas o fichas previstas","rol":"den","unidad":"numero"}]', 1),
  ('chef', 'controles_calidad', 'Controles de calidad',
   'Platos muestreados y platos conformes con el estándar.',
   'Porcentaje de conformidad culinaria.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"conformes","label":"Platos conformes con el estándar","rol":"num","unidad":"numero"},
     {"key":"muestreados","label":"Platos muestreados","rol":"den","unidad":"numero"}]', 2),
  ('chef', 'capacitacion_cocina', 'Capacitación de cocina',
   'Sesiones previstas y ejecutadas en el equipo.',
   'Cumplimiento de capacitación.',
   'ratio', 'porcentaje', 'mayor', false, false, null, null,
   '[{"key":"ejecutadas","label":"Sesiones ejecutadas","rol":"num","unidad":"numero"},
     {"key":"previstas","label":"Sesiones previstas","rol":"den","unidad":"numero"}]', 3)
) as v(area, codigo, nombre, dato, resultado, calculo, unidad, sentido, acumulado, exceso, ref, ref_label, campos, orden)
join areas a on a.slug = v.area;

-- ---------------------------------------------------------------------
-- Metas propuestas (INACTIVAS hasta la aprobación de Gerencia).
-- Se aplican al valor principal de cada indicador.
-- ---------------------------------------------------------------------
insert into metas (indicador_id, empresa_id, operador, meta, tolerancia)
select i.id, null, v.op, v.meta, v.tol
from (values
  ('satisfaccion_postventa', '>=', 90,  5),
  ('publicidad_pagada',      '<=', 100, 5),
  ('incidencias',            '>=', 90,  10),
  ('entregables',            '>=', 90,  10),
  ('inspecciones',           '>=', 100, 10),
  ('registros_conformes',    '>=', 95,  5),
  ('hallazgos',              '>=', 80,  10),
  ('capacitaciones_inocuidad','>=', 100, 10),
  ('obligaciones',           '>=', 100, 0),
  ('acciones_mejora',        '>=', 90,  10),
  ('reclamos',               '>=', 95,  5),
  ('requerimientos_tiempo',  '>=', 95,  5),
  ('quiebres_stock',         '<=', 2,   2),
  ('recetas_estandarizadas', '>=', 90,  10),
  ('controles_calidad',      '>=', 95,  5),
  ('capacitacion_cocina',    '>=', 100, 10),
  ('tripadvisor',            '>=', 4.5, 0.3)
) as v(codigo, op, meta, tol)
join indicadores i on i.codigo = v.codigo;

-- Los usuarios se crean con database/02b_usuarios.sql (no se sube al repositorio).
