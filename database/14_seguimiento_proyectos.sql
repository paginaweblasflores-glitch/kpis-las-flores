-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 14 · SEGUIMIENTO DE PROYECTOS Y DIAGRAMA DE GANTT
-- Registrar proyectos y actividades del Área de Sistemas.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

create table if not exists proyectos (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null check (char_length(nombre) between 2 and 120),
  responsable   text not null check (char_length(responsable) between 2 and 120),
  fecha_inicio  date not null,
  fecha_fin     date not null,
  creado_por    uuid references usuarios(id),
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint proyectos_fechas_chk check (fecha_fin >= fecha_inicio)
);

create table if not exists proyecto_actividades (
  id            uuid primary key default gen_random_uuid(),
  proyecto_id   uuid not null references proyectos(id) on delete cascade,
  nombre        text not null check (char_length(nombre) between 2 and 160),
  responsable   text not null check (char_length(responsable) between 2 and 120),
  fecha_inicio  date not null,
  fecha_fin     date not null,
  avance        smallint not null default 0 check (avance between 0 and 100),
  creado_por    uuid references usuarios(id),
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint proyecto_actividades_fechas_chk check (fecha_fin >= fecha_inicio)
);

create index if not exists proyecto_actividades_proyecto_fechas_idx
  on proyecto_actividades (proyecto_id, fecha_inicio, fecha_fin);

alter table proyectos enable row level security;
alter table proyecto_actividades enable row level security;
revoke all on proyectos, proyecto_actividades from anon, authenticated;
grant select, insert, update, delete on proyectos, proyecto_actividades to service_role;
