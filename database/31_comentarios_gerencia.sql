-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 31 · COMENTARIOS de Gerencia en cada indicador, con respuesta del área
--
-- Solo agrega una tabla nueva. No cambia ni borra ningún indicador, registro ni dato existente.
-- Seguro de ejecutar varias veces.
--
-- Cada indicador tiene una conversación por negocio (Las Flores, Hotel Umaru, Mamina):
-- Gerencia escribe, el área de ese negocio responde y Gerencia puede dar su conformidad.
-- =====================================================================

create table if not exists comentarios_indicador (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   smallint not null references empresas(id),
  area_id      smallint not null references areas(id),
  indicador_id int not null references indicadores(id) on delete cascade,
  usuario_id   uuid references usuarios(id) on delete set null,
  de_gerencia  boolean not null,
  tipo         text not null default 'comentario' check (tipo in ('comentario', 'conforme')),
  texto        text not null default '' check (length(texto) <= 1000),
  creado_en    timestamptz not null default now(),
  constraint comentarios_con_texto check (tipo = 'conforme' or length(trim(texto)) > 0),
  constraint comentarios_conforme_gerencia check (tipo <> 'conforme' or de_gerencia)
);
create index if not exists comentarios_indicador_area on comentarios_indicador (area_id, empresa_id, creado_en desc);
create index if not exists comentarios_indicador_fecha on comentarios_indicador (creado_en desc);

-- Permisos: como el resto del sistema, solo el servidor (service_role) lee y escribe
alter table comentarios_indicador enable row level security;
revoke all on comentarios_indicador from anon, authenticated;
grant select, insert, update, delete on comentarios_indicador to service_role;

notify pgrst, 'reload schema';

-- Verificación: debe salir una fila con 0
select count(*) as comentarios from comentarios_indicador;
