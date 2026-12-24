-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 30 · VALIDACIÓN de los registros diarios (Administración acepta u observa)
--
-- Solo agrega una tabla y una vista nuevas. No cambia ni borra ningún registro ni indicador.
-- Seguro de ejecutar varias veces.
--
-- revisiones           : la decisión sobre un registro. «version» guarda qué versión se revisó: si el área lo
--                        corrige después, la versión ya no coincide y el registro vuelve a quedar por validar.
-- movimientos_revision : los registros con su estado. Solo entran los creados desde el 24/12/2026 a las 4 p. m.
--                        (hora de Lima); lo anterior no pasa por validación.
-- =====================================================================

create table if not exists revisiones (
  movimiento_id uuid primary key references movimientos(id) on delete cascade,
  estado        text not null check (estado in ('validado', 'observado')),
  motivo        text check (length(motivo) <= 600),
  version       timestamptz not null,
  revisado_por  uuid references usuarios(id) on delete set null,
  revisado_en   timestamptz not null default now(),
  constraint revisiones_motivo check (estado <> 'observado' or length(trim(coalesce(motivo, ''))) > 0)
);

-- Permisos: como el resto del sistema, solo el servidor (service_role) lee y escribe
alter table revisiones enable row level security;
revoke all on revisiones from anon, authenticated;
grant select, insert, update, delete on revisiones to service_role;

create index if not exists movimientos_creado_en on movimientos (creado_en);

create or replace view movimientos_revision with (security_invoker = true) as
select m.id, m.empresa_id, m.area_id, m.indicador_id, m.fecha, m.fecha_hasta, m.tipo, m.valores, m.lineas,
       m.detalle, m.evidencia, m.creado_por, m.creado_en, m.actualizado_en,
       case when r.version = m.actualizado_en then r.estado else 'pendiente' end as revision,
       case when r.version = m.actualizado_en then r.motivo end as motivo,
       r.revisado_por, r.revisado_en
  from movimientos m
  left join revisiones r on r.movimiento_id = m.id
 where m.creado_en >= timestamptz '2026-12-24 16:00:00-05';

revoke all on movimientos_revision from anon, authenticated;
grant select on movimientos_revision to service_role;

notify pgrst, 'reload schema';

-- Verificación: debe salir una fila (al inicio, casi todo en 0)
select count(*) filter (where revision = 'pendiente') as por_validar,
       count(*) filter (where revision = 'observado') as observados,
       count(*) filter (where revision = 'validado')  as validados
  from movimientos_revision;
