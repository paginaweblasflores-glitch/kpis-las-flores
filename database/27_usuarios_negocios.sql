-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 27 · NEGOCIOS DE CADA USUARIO
--   usuarios.negocios : negocios que lleva (null = los tres: Gerencia, Marketing, Logística y Sistemas)
--   areas.negocios    : negocios donde existe el área (null = todos)
-- Los usuarios de Las Flores pasan a llamarse «<Área> Las Flores» y llevan Las Flores y Mamina.
-- Conservan su contraseña y todo lo que registraron. Se agrega el área Maitre (solo Umaru).
-- Los usuarios de Umaru se crean con 27b_usuarios_umaru.local.sql (no se sube: lleva contraseñas).
--
-- No borra nada. Seguro de ejecutar varias veces.
-- =====================================================================

alter table usuarios add column if not exists negocios smallint[] check (cardinality(negocios) > 0);
alter table areas    add column if not exists negocios smallint[] check (cardinality(negocios) > 0);

-- 1. Nombres nuevos y sus negocios
update usuarios
   set nombre         = usuario || ' Las Flores',
       usuario        = usuario || ' Las Flores',
       negocios       = (select array_agg(id order by orden) from empresas where slug in ('las-flores', 'mamina')),
       actualizado_en = now()
 where usuario in ('Administración', 'Ventas', 'Inocuidad', 'Producción', 'Contabilidad', 'Chef ejecutivo');

-- 2. Áreas propias de un negocio
insert into areas (slug, nombre, descripcion, icono, orden, modo, negocios)
select 'maitre', 'Maitre', 'Atención y servicio en sala', 'concierge-bell', 10, 'diario',
       (select array_agg(id) from empresas where slug = 'umaru')
 where not exists (select 1 from areas where slug = 'maitre');

update areas
   set negocios = (select array_agg(id order by orden) from empresas where slug in ('las-flores', 'mamina'))
 where slug = 'chef' and negocios is null;

notify pgrst, 'reload schema';

-- Verificación
select u.usuario, coalesce((select string_agg(e.nombre, ', ' order by e.orden) from empresas e where e.id = any (u.negocios)), 'Todos') as negocios
  from usuarios u order by u.usuario;
