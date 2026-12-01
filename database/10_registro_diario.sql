-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 10 · REGISTRO DIARIO (Ventas y Marketing) · reunión con Gerencia 01/12/2026
--
-- Ventas y Marketing ya no llenan un reporte mensual: registran cada
-- indicador cuando quieren (con la fecha del día). El sistema arma el mes
-- solo: suma las ventas, toma el último total del CRM, cuenta convenios, etc.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

-- Modo de trabajo de cada área
alter table areas add column if not exists modo text not null default 'mensual';
alter table areas drop constraint if exists areas_modo_check;
alter table areas add constraint areas_modo_check check (modo in ('mensual', 'diario'));
update areas set modo = 'diario' where slug in ('ventas', 'marketing');

-- Formulario de captura de los indicadores diarios (null = indicador mensual)
alter table indicadores add column if not exists captura jsonb;

-- ---------------------------------------------------------------------
-- Movimientos: cada registro que hace el área (una venta del día, el total
-- del CRM, un convenio firmado, el presupuesto de publicidad...)
-- ---------------------------------------------------------------------
create table if not exists movimientos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     smallint not null references empresas(id),
  area_id        smallint not null references areas(id),
  indicador_id   int not null references indicadores(id) on delete cascade,
  fecha          date not null,
  tipo           text not null default 'registro' check (tipo in ('registro', 'presupuesto')),
  valores        jsonb not null default '{}'::jsonb,  -- números del registro
  lineas         jsonb,                               -- montos sueltos: venta 1, venta 2...
  detalle        text,                                -- texto (p. ej. nombre del convenio)
  evidencia      text,                                -- archivos y enlaces (uno por línea)
  creado_por     uuid references usuarios(id),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists movimientos_empresa_ind_fecha on movimientos (empresa_id, indicador_id, fecha);
create index if not exists movimientos_area_fecha on movimientos (area_id, fecha);

alter table movimientos enable row level security;
revoke all on movimientos from anon, authenticated;
grant select, insert, update, delete on movimientos to service_role;

-- ---------------------------------------------------------------------
-- VENTAS
-- ---------------------------------------------------------------------
update indicadores set
  dato = 'Importe de cada venta o reserva, con su boleta.',
  resultado = 'Ventas por día, total del mes y tendencia.',
  campos = '[{"key":"valor","label":"Ventas del mes","unidad":"soles"}]',
  captura = '{"lineas":{"key":"valor","label":"Venta","unidad":"soles"},"evidencia":"obligatoria"}'
where codigo = 'ventas_generadas';

update indicadores set
  dato = 'Total de contactos del CRM y saludos de cumpleaños.',
  resultado = 'Crecimiento de la base de clientes.',
  campos = '[{"key":"valor","label":"Total de contactos","unidad":"numero"},
             {"key":"cumpleaneros","label":"Cumpleañeros","unidad":"numero","extra":true,"opcional":true},
             {"key":"saludos","label":"Saludos de cumpleaños","unidad":"numero","extra":true,"opcional":true}]',
  captura = '{"campos":[{"key":"valor","label":"Total de contactos en el CRM","unidad":"numero","agrega":"ultimo"},
                        {"key":"cumpleaneros","label":"Cumpleañeros del día","unidad":"numero","agrega":"suma","opcional":true},
                        {"key":"saludos","label":"Saludos realizados","unidad":"numero","agrega":"suma","opcional":true}],
              "evidencia":"opcional"}'
where codigo = 'clientes_crm';

update indicadores set
  dato = 'Cada convenio firmado, con su documento.',
  resultado = 'Convenios del mes y acumulado del año.',
  campos = '[{"key":"valor","label":"Convenios firmados","unidad":"numero"}]',
  captura = '{"texto":{"label":"Institución o empresa","ayuda":"Ej.: Colegio de Abogados"},"conteo":"valor","evidencia":"obligatoria"}'
where codigo = 'convenios';

update indicadores set
  dato = 'Deliveries atendidos, clientes contactados y clientes llamados.',
  resultado = 'Porcentaje de clientes llamados.',
  campos = '[{"key":"llamadas","label":"Clientes llamados","rol":"num","unidad":"numero"},
             {"key":"clientes_contactados","label":"Clientes contactados","unidad":"numero","extra":true,"opcional":true},
             {"key":"deliveries","label":"Deliveries","rol":"den","unidad":"numero"}]',
  captura = '{"campos":[{"key":"deliveries","label":"Deliveries","unidad":"numero","agrega":"suma"},
                        {"key":"llamadas","label":"Clientes llamados","unidad":"numero","agrega":"suma"},
                        {"key":"clientes_contactados","label":"Clientes contactados","unidad":"numero","agrega":"suma"}],
              "evidencia":"opcional"}'
where codigo = 'satisfaccion_postventa';

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido,
                         acumulado_anual, permite_exceso, campos, captura, orden)
select a.id, 'proformas', 'Proformas',
       'Proformas realizadas.',
       'Porcentaje de conversión de proformas.',
       'ratio', 'porcentaje', 'mayor', false, false,
       '[{"key":"concretadas","label":"Proformas concretadas","rol":"num","unidad":"numero"},
         {"key":"enviadas","label":"Proformas enviadas","rol":"den","unidad":"numero"}]',
       '{"campos":[{"key":"enviadas","label":"Proformas enviadas","unidad":"numero","agrega":"suma"},
                   {"key":"concretadas","label":"Proformas concretadas","unidad":"numero","agrega":"suma"}],
         "evidencia":"opcional"}',
       5
from areas a where a.slug = 'ventas'
on conflict (codigo) do update set
  area_id = excluded.area_id,
  nombre = excluded.nombre,
  dato = excluded.dato,
  resultado = excluded.resultado,
  calculo = excluded.calculo,
  unidad = excluded.unidad,
  sentido = excluded.sentido,
  acumulado_anual = excluded.acumulado_anual,
  permite_exceso = excluded.permite_exceso,
  campos = excluded.campos,
  captura = excluded.captura,
  orden = excluded.orden,
  activo = true;

-- ---------------------------------------------------------------------
-- MARKETING
-- ---------------------------------------------------------------------
update indicadores set
  dato = 'Total de seguidores por red, con captura de pantalla.',
  resultado = 'Seguidores ganados y tendencia.',
  campos = '[{"key":"facebook","label":"Facebook","unidad":"numero"},
             {"key":"instagram","label":"Instagram","unidad":"numero"},
             {"key":"tiktok","label":"TikTok","unidad":"numero"}]',
  captura = '{"campos":[{"key":"facebook","label":"Facebook","unidad":"numero","agrega":"ultimo"},
                        {"key":"instagram","label":"Instagram","unidad":"numero","agrega":"ultimo"},
                        {"key":"tiktok","label":"TikTok","unidad":"numero","agrega":"ultimo"}],
              "evidencia":"obligatoria"}'
where codigo = 'seguidores_redes';

update indicadores set
  dato = 'Calificación y puesto en el ranking, con captura.',
  resultado = 'Calificación y puesto por fecha.',
  campos = '[{"key":"calificacion","label":"Calificación (sobre 5)","rol":"calificacion","unidad":"rating"},
             {"key":"posicion","label":"Puesto en el ranking","rol":"posicion","unidad":"posicion"}]',
  captura = '{"campos":[{"key":"calificacion","label":"Calificación (sobre 5)","unidad":"rating","agrega":"ultimo"},
                        {"key":"posicion","label":"Puesto en el ranking","unidad":"posicion","agrega":"ultimo"}],
              "evidencia":"obligatoria","grafico":false}'
where codigo = 'tripadvisor';

update indicadores set
  dato = 'Presupuesto recibido del mes y cada publicidad pagada.',
  resultado = 'Porcentaje del presupuesto gastado.',
  campos = '[{"key":"gastado","label":"Gastado","rol":"num","unidad":"soles"},
             {"key":"presupuesto","label":"Presupuesto del mes","rol":"den","unidad":"soles"}]',
  captura = '{"lineas":{"key":"gastado","label":"Publicidad","unidad":"soles"},
              "presupuesto":{"key":"presupuesto","label":"Presupuesto del mes"},
              "evidencia":"opcional"}'
where codigo = 'publicidad_pagada';

-- Visitas a la web sale (no hay un número que sirva); entra LlamaFood
update indicadores set activo = false where codigo = 'visitas_web';

insert into indicadores (area_id, codigo, nombre, dato, resultado, calculo, unidad, sentido,
                         acumulado_anual, permite_exceso, campos, captura, orden)
select a.id, 'yama_food', 'LlamaFood',
       'Venta, pedidos, errores y calificación de la semana.',
       'Venta por semana y tendencia.',
       'valor', 'soles', 'mayor', false, false,
       '[{"key":"valor","label":"Venta","unidad":"soles"},
         {"key":"pedidos","label":"Pedidos","unidad":"numero","extra":true,"opcional":true},
         {"key":"errores","label":"Errores","unidad":"numero","extra":true,"opcional":true},
         {"key":"calificacion","label":"Calificación","unidad":"rating","extra":true,"opcional":true}]',
       '{"campos":[{"key":"valor","label":"Venta de la semana","unidad":"soles","agrega":"suma"},
                   {"key":"pedidos","label":"Pedidos","unidad":"numero","agrega":"suma"},
                   {"key":"errores","label":"Errores","unidad":"numero","agrega":"suma"},
                   {"key":"calificacion","label":"Calificación (sobre 5)","unidad":"rating","agrega":"ultimo"}],
         "evidencia":"opcional","frecuencia":"semanal"}',
       5
from areas a where a.slug = 'marketing'
on conflict (codigo) do update set
  nombre = excluded.nombre, dato = excluded.dato, resultado = excluded.resultado,
  campos = excluded.campos, captura = excluded.captura, activo = true;
