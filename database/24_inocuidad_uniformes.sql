-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 24 · INOCUIDAD · Uniformes del personal (renovación cada 6 meses)
-- La lista del personal se carga aparte con 24b_mozos.local.sql, que tiene
-- datos personales y no se sube a GitHub.
--
-- Solo agrega tablas nuevas (prefijo inocuidad_). Seguro de ejecutar varias veces.
-- =====================================================================

create table if not exists inocuidad_mozo (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     integer not null references empresas(id) on delete restrict,
  nombre         text not null check (length(trim(nombre)) between 3 and 120),
  grupo          text check (length(grupo) <= 40),
  activo         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create unique index if not exists ux_inocuidad_mozo_nombre on inocuidad_mozo (empresa_id, lower(nombre));

create table if not exists inocuidad_uniforme_entrega (
  id          uuid primary key default gen_random_uuid(),
  mozo_id     uuid not null references inocuidad_mozo(id) on delete cascade,
  empresa_id  integer not null references empresas(id) on delete restrict,
  fecha       date not null,
  vence       date not null check (vence > fecha),
  observacion text check (length(observacion) <= 500),
  creado_por  uuid references usuarios(id) on delete set null,
  creado_en   timestamptz not null default now()
);
create index if not exists ix_inocuidad_uniforme_mozo on inocuidad_uniforme_entrega (mozo_id, fecha desc);

alter table inocuidad_mozo             enable row level security;
alter table inocuidad_uniforme_entrega enable row level security;
revoke all on inocuidad_mozo, inocuidad_uniforme_entrega from anon, authenticated;
grant select, insert, update, delete on inocuidad_mozo, inocuidad_uniforme_entrega to service_role;

-- Verificación
select (select count(*) from inocuidad_mozo) as personal,
       (select count(*) from inocuidad_uniforme_entrega) as entregas;
