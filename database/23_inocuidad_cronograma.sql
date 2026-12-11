-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 23 · INOCUIDAD · Cronograma del mes con recordatorios
-- Actividades que el área programa (reuniones, capacitaciones, inspecciones
-- u otras), únicas o repetidas cada semana o cada mes, y lo que se hizo en
-- cada fecha. La campanita avisa los días de aviso antes de cada una.
--
-- Solo agrega tablas nuevas (prefijo inocuidad_). Seguro de ejecutar varias veces.
-- =====================================================================

create table if not exists inocuidad_actividad (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   integer not null references empresas(id) on delete restrict,
  nombre       text not null check (length(trim(nombre)) between 3 and 160),
  descripcion  text check (length(descripcion) <= 1000),
  categoria    text not null default 'otro' check (categoria in ('inspeccion', 'reunion', 'capacitacion', 'otro')),
  frecuencia   text not null default 'unica' check (frecuencia in ('unica', 'semanal', 'mensual')),
  dias_semana  smallint[] not null default '{}',          -- 1 = lunes … 7 = domingo (semanal)
  dia_mes      smallint check (dia_mes between 1 and 31), -- mensual
  fecha_inicio date not null,                              -- única: la fecha; repetida: desde cuándo
  fecha_fin    date,                                       -- repetida: hasta cuándo (vacío = sin fin)
  hora         time,
  dias_aviso   smallint not null default 1 check (dias_aviso between 0 and 60),
  activo       boolean not null default true,
  creado_por   uuid references usuarios(id) on delete set null,
  creado_en    timestamptz not null default now(),
  check (fecha_fin is null or fecha_fin >= fecha_inicio)
);
create index if not exists ix_inocuidad_actividad_empresa on inocuidad_actividad (empresa_id) where activo;

-- Lo que pasó en cada fecha programada (sin fila = pendiente)
create table if not exists inocuidad_actividad_registro (
  id           uuid primary key default gen_random_uuid(),
  actividad_id uuid not null references inocuidad_actividad(id) on delete cascade,
  fecha        date not null,
  estado       text not null check (estado in ('cumplida', 'no_cumplida', 'anulada')),
  nota         text check (length(nota) <= 500),
  creado_por   uuid references usuarios(id) on delete set null,
  creado_en    timestamptz not null default now(),
  unique (actividad_id, fecha)
);

alter table inocuidad_actividad          enable row level security;
alter table inocuidad_actividad_registro enable row level security;
revoke all on inocuidad_actividad, inocuidad_actividad_registro from anon, authenticated;
grant select, insert, update, delete on inocuidad_actividad, inocuidad_actividad_registro to service_role;

-- Verificación
select (select count(*) from inocuidad_actividad) as actividades;
