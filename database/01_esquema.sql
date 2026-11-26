-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 01 · ESQUEMA
-- Ejecutar en Supabase → SQL Editor (en este orden: 01, 02 y opcional 03)
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Limpieza (permite re-ejecutar el script desde cero)
-- ---------------------------------------------------------------------
drop table if exists avisos_vistos cascade;
drop table if exists auditoria cascade;
drop table if exists metas cascade;
drop table if exists registro_valores cascade;
drop table if exists registros cascade;
drop table if exists indicadores cascade;
drop table if exists usuarios cascade;
drop table if exists areas cascade;
drop table if exists empresas cascade;
drop type if exists rol_usuario cascade;
drop type if exists tipo_calculo cascade;
drop type if exists estado_registro cascade;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
-- gerencia       : visualiza todo, aprueba metas y semáforos
-- administracion : registra su área y valida los cierres de todas las áreas
-- sistemas       : registra su área y administra usuarios (no altera cifras aprobadas)
-- area           : registra únicamente los datos de su área
create type rol_usuario as enum ('gerencia', 'administracion', 'sistemas', 'area');

-- valor  : un monto o cantidad (o la suma de varios campos) comparado mes a mes
-- ratio  : logrado / total × 100 (admite grupos, p. ej. salón y delivery)
-- saldo  : abiertos / resueltos con saldo pendiente acumulado
-- rating : calificación (sobre 5) y posición en el ranking
create type tipo_calculo as enum ('valor', 'ratio', 'saldo', 'rating');

create type estado_registro as enum ('borrador', 'enviado', 'observado', 'validado');

-- ---------------------------------------------------------------------
-- Empresas de la corporación
-- ---------------------------------------------------------------------
create table empresas (
  id            smallserial primary key,
  slug          text not null unique,
  nombre        text not null,
  razon_social  text,
  ruc           text,
  color         text not null default '#B3122E',
  logo          text,           -- logo para fondos claros
  logo_claro    text,           -- logo para fondos oscuros
  icono         text,
  orden         int  not null default 0,
  activo        boolean not null default true
);

-- ---------------------------------------------------------------------
-- Áreas
-- ---------------------------------------------------------------------
create table areas (
  id          smallserial primary key,
  slug        text not null unique,
  nombre      text not null,
  descripcion text,
  icono       text,
  orden       int not null default 0
);

-- ---------------------------------------------------------------------
-- Usuarios (acceso por área). Contraseña cifrada con bcrypt (pgcrypto).
-- ---------------------------------------------------------------------
create table usuarios (
  id             uuid primary key default gen_random_uuid(),
  usuario        text not null unique,
  nombre         text not null,
  cargo          text,
  area_id        smallint references areas(id),
  rol            rol_usuario not null default 'area',
  responsable    text,           -- persona designada para llenar los datos del área
  password_hash  text not null,
  activo         boolean not null default true,
  ultimo_acceso  timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint usuarios_area_chk check (rol = 'gerencia' or area_id is not null)
);

-- ---------------------------------------------------------------------
-- Catálogo de indicadores (bloques de captura por área)
--   campos: arreglo JSON con la definición de cada dato que se pide
--     { "key": "valor", "label": "...", "unidad": "soles|numero|rating|posicion",
--       "rol": "num|den|abiertos|resueltos|calificacion|posicion",
--       "grupo": "Salón", "opcional": true, "ayuda": "..." }
-- ---------------------------------------------------------------------
create table indicadores (
  id                  serial primary key,
  area_id             smallint not null references areas(id) on delete cascade,
  codigo              text not null unique,
  nombre              text not null,         -- bloque del formulario
  dato                text not null,         -- dato que completa el responsable
  resultado           text not null,         -- resultado automático
  calculo             tipo_calculo not null,
  unidad              text not null default 'numero',  -- unidad del valor principal
  sentido             text not null default 'mayor' check (sentido in ('mayor','menor')),
  acumulado_anual     boolean not null default false,
  permite_exceso      boolean not null default false,  -- ratio puede superar 100 %
  referencia_codigo   text,                  -- % sobre otro indicador (misma empresa y mes)
  referencia_etiqueta text,
  campos              jsonb not null,
  orden               int not null default 0,
  activo              boolean not null default true
);
create index on indicadores(area_id);

-- ---------------------------------------------------------------------
-- Registro mensual: una cabecera por empresa + área + mes
-- ---------------------------------------------------------------------
create table registros (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      smallint not null references empresas(id),
  area_id         smallint not null references areas(id),
  anio            int not null check (anio between 2020 and 2100),
  mes             int not null check (mes between 1 and 12),
  estado          estado_registro not null default 'borrador',
  responsable     text,
  fecha_envio     timestamptz,
  observacion     text,
  creado_por      uuid references usuarios(id),
  actualizado_por uuid references usuarios(id),
  validado_por    uuid references usuarios(id),
  validado_en     timestamptz,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (empresa_id, area_id, anio, mes)
);
create index on registros(anio, mes);
create index on registros(estado);

-- Valores por bloque. "valores" guarda null = pendiente de reporte, 0 = cero comprobado.
create table registro_valores (
  registro_id  uuid not null references registros(id) on delete cascade,
  indicador_id int  not null references indicadores(id) on delete cascade,
  valores      jsonb not null default '{}'::jsonb,
  evidencia    text,       -- enlace o referencia al origen del dato
  nota         text,
  primary key (registro_id, indicador_id)
);

-- ---------------------------------------------------------------------
-- Metas y semáforos (se activan tras la aprobación de Gerencia)
-- empresa_id null = aplica a todas las empresas
-- ---------------------------------------------------------------------
create table metas (
  id            serial primary key,
  indicador_id  int not null references indicadores(id) on delete cascade,
  empresa_id    smallint references empresas(id) on delete cascade,
  operador      text not null default '>=' check (operador in ('>=','<=')),
  meta          numeric not null,
  tolerancia    numeric not null default 5,  -- margen para el estado "amarillo"
  activo        boolean not null default false,
  aprobado_por  uuid references usuarios(id),
  aprobado_en   timestamptz,
  actualizado_en timestamptz not null default now(),
  unique nulls not distinct (indicador_id, empresa_id)
);

-- ---------------------------------------------------------------------
-- Historial de cambios y aprobaciones
-- ---------------------------------------------------------------------
create table auditoria (
  id          bigserial primary key,
  registro_id uuid references registros(id) on delete cascade,
  usuario_id  uuid references usuarios(id),
  accion      text not null,      -- creado, guardado, enviado, validado, observado, reabierto, usuario, meta
  detalle     jsonb,
  creado_en   timestamptz not null default now()
);
create index on auditoria(registro_id);
create index on auditoria(creado_en desc);

-- Avisos que cada usuario ya vio / abrió (campana de avisos)
create table avisos_vistos (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  clave      text not null,
  visto_en   timestamptz not null default now(),
  abierto_en timestamptz,
  primary key (usuario_id, clave)
);

-- ---------------------------------------------------------------------
-- Seguridad: RLS activo y sin políticas públicas.
-- Solo el servidor de Next.js (service_role) accede a los datos;
-- los permisos por área se aplican en el servidor.
-- ---------------------------------------------------------------------
alter table empresas         enable row level security;
alter table areas            enable row level security;
alter table usuarios         enable row level security;
alter table indicadores      enable row level security;
alter table registros        enable row level security;
alter table registro_valores enable row level security;
alter table metas            enable row level security;
alter table auditoria        enable row level security;
alter table avisos_vistos    enable row level security;

-- Privilegios explícitos: los proyectos nuevos de Supabase ya no los otorgan por defecto.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------
-- Funciones de autenticación
-- ---------------------------------------------------------------------
create or replace function fn_hash_password(p_password text)
returns text
language sql
security definer
set search_path = public, extensions
as $$
  select extensions.crypt(p_password, extensions.gen_salt('bf', 10));
$$;

create or replace function fn_login(p_usuario_id uuid, p_password text)
returns table (id uuid, usuario text, nombre text, cargo text, rol rol_usuario, area_id smallint)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return query
  update usuarios u
     set ultimo_acceso = now()
   where u.id = p_usuario_id
     and u.activo
     and u.password_hash = extensions.crypt(p_password, u.password_hash)
  returning u.id, u.usuario, u.nombre, u.cargo, u.rol, u.area_id;
end;
$$;

create or replace function fn_cambiar_password(p_usuario_id uuid, p_password text)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update usuarios
     set password_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
         actualizado_en = now()
   where id = p_usuario_id;
$$;

create or replace function fn_verificar_password(p_usuario_id uuid, p_password text)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from usuarios
     where id = p_usuario_id
       and password_hash = extensions.crypt(p_password, password_hash)
  );
$$;

revoke all on function fn_hash_password(text)            from public, anon, authenticated;
revoke all on function fn_login(uuid, text)               from public, anon, authenticated;
revoke all on function fn_cambiar_password(uuid, text)    from public, anon, authenticated;
revoke all on function fn_verificar_password(uuid, text)  from public, anon, authenticated;
grant execute on function fn_hash_password(text)           to service_role;
grant execute on function fn_login(uuid, text)              to service_role;
grant execute on function fn_cambiar_password(uuid, text)   to service_role;
grant execute on function fn_verificar_password(uuid, text) to service_role;

-- Fecha de actualización automática
create or replace function fn_touch() returns trigger language plpgsql as $$
begin new.actualizado_en = now(); return new; end; $$;

create trigger trg_registros_touch before update on registros
  for each row execute function fn_touch();
create trigger trg_metas_touch before update on metas
  for each row execute function fn_touch();

-- Bloqueo de cifras validadas: un registro validado no puede cambiar sus valores
create or replace function fn_bloquear_validado() returns trigger language plpgsql as $$
declare v_estado estado_registro;
begin
  select estado into v_estado from registros
   where id = coalesce(new.registro_id, old.registro_id);
  if v_estado = 'validado' then
    raise exception 'El registro está validado: sus cifras no pueden modificarse.';
  end if;
  return coalesce(new, old);
end; $$;

create trigger trg_valores_bloqueo before insert or update or delete on registro_valores
  for each row execute function fn_bloquear_validado();
