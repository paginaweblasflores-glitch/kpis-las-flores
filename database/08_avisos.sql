-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 08 · AVISOS VISTOS POR USUARIO
-- Guarda qué avisos ya vio cada usuario (para apagar el punto rojo de la
-- campana) y cuáles ya abrió (para que desaparezcan de la lista).
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

create table if not exists avisos_vistos (
  usuario_id uuid not null references usuarios(id) on delete cascade,
  clave      text not null,          -- identificador estable del aviso (tipo|empresa|área|indicador|periodo)
  visto_en   timestamptz not null default now(),
  abierto_en timestamptz,            -- cuando el usuario hizo clic: el aviso ya no se muestra
  primary key (usuario_id, clave)
);

alter table avisos_vistos enable row level security;
revoke all on avisos_vistos from anon, authenticated;
grant select, insert, update, delete on avisos_vistos to service_role;
