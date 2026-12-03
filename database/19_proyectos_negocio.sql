-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 19 · NEGOCIO DE CADA PROYECTO (Área de Sistemas)
-- Cada proyecto sale en el cronograma de su negocio; sin negocio (null)
-- es de toda la corporación y sale en los tres.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

alter table proyectos add column if not exists empresa_id smallint references empresas(id);

update proyectos p set empresa_id = e.id
from (values
  ('Página web del Restaurante Las Flores',             'las-flores'),
  ('Tarjetas digitales de cumpleaños',                  'las-flores'),
  ('Formulario de campañas de venta y sorteos',         'las-flores'),
  ('Sistema de cafetines escolares',                    'las-flores'),
  ('Sistema de Almacén — Las Flores (Almacén 1 y 2)',   'las-flores'),
  ('Carta digital de Las Flores',                       'las-flores'),
  ('Encuesta de satisfacción del cliente — Hotel Umaru','umaru'),
  ('Sistema de Almacén — Hotel Umaru',                  'umaru'),
  ('Página web de Mamina Restobar',                     'mamina')
) as v(nombre, slug)
join empresas e on e.slug = v.slug
where p.nombre = v.nombre and p.empresa_id is null;

-- Los de toda la corporación quedan en Restaurante Las Flores (Umaru y Mamina solo ven los suyos)
update proyectos set empresa_id = (select id from empresas where slug = 'las-flores') where empresa_id is null;
