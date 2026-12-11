-- =====================================================================
-- 25 · Inocuidad: hallazgos registrados fuera de la inspección semanal
-- Solo agrega una tabla nueva (no toca indicadores, registros ni datos existentes).
--
-- inocuidad_hallazgo_registro : hallazgo encontrado en cualquier momento (no en la hoja semanal).
--   Cada uno crea su registro en el indicador «Hallazgos» (movimiento_id) y se actualiza al cambiar su estado.
--   Los hallazgos de la inspección semanal siguen en inocuidad_hallazgo.
-- =====================================================================

create table if not exists inocuidad_hallazgo_registro (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     integer not null references empresas(id) on delete restrict,
  fecha          date not null,
  zona_texto     text check (length(zona_texto) <= 120),
  hallazgo       text not null check (length(trim(hallazgo)) between 3 and 1000),
  accion         text check (length(accion) <= 1000),
  responsable    text check (length(responsable) <= 120),
  plazo          text check (length(plazo) <= 60),
  estado         text not null default 'pendiente' check (estado in ('pendiente', 'en_atencion', 'solucionado')),
  cerrado_en     date,
  evidencia      text,
  movimiento_id  uuid references movimientos(id) on delete set null,
  creado_por     uuid references usuarios(id) on delete set null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists ix_inocuidad_hallazgo_registro on inocuidad_hallazgo_registro (empresa_id, fecha desc);

-- Permisos: como el resto del sistema, solo el servidor (service_role) lee y escribe
alter table inocuidad_hallazgo_registro enable row level security;
revoke all on inocuidad_hallazgo_registro from anon, authenticated;
grant select, insert, update, delete on inocuidad_hallazgo_registro to service_role;

-- Verificación
select count(*) as hallazgos_registrados from inocuidad_hallazgo_registro;
