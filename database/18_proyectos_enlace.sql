-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE KPIs
-- 18 · ENLACE DE CADA PROYECTO (Área de Sistemas)
-- El diagrama de Gantt muestra un botón que abre el sistema publicado.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

alter table proyectos add column if not exists enlace text;

alter table proyectos drop constraint if exists proyectos_enlace_chk;
alter table proyectos add constraint proyectos_enlace_chk
  check (enlace is null or (enlace ~ '^https://' and char_length(enlace) <= 300));

-- Enlaces de los sistemas publicados (Informe de avance de Sistemas, octubre 2026)
update proyectos p set enlace = v.enlace
from (values
  ('Página web del Restaurante Las Flores',            'https://www.restaurantelasflores.com/'),
  ('CRM corporativo',                                  'https://crm-grupo-las-flores.vercel.app/login'),
  ('Página web de Mamina Restobar',                    'https://restobar-mamina.vercel.app/'),
  ('Sistema de Almacén — Almacén 3',                   'https://las-flores-almacen.vercel.app/'),
  ('Tarjetas digitales de cumpleaños',                 'https://cumples-marketing.vercel.app/'),
  ('Formulario de campañas de venta y sorteos',        'https://sorteo-las-flores.vercel.app/'),
  ('Encuesta de satisfacción del cliente — Hotel Umaru','https://encuesta-umaru-5ie5.vercel.app/'),
  ('Sistema de cafetines escolares',                   'https://las-flores-cafetines.vercel.app/login'),
  ('Sistema de Logística',                             'https://logistica-las-flores.vercel.app/'),
  ('Sistema de Almacén — Las Flores (Almacén 1 y 2)',  'https://logistica-las-flores.vercel.app/'),
  ('Sistema de Almacén — Hotel Umaru',                 'https://logistica-las-flores.vercel.app/'),
  ('Sistema de KPIs',                                  'https://kpis-las-flores.vercel.app/')
) as v(nombre, enlace)
where p.nombre = v.nombre and p.enlace is null;
