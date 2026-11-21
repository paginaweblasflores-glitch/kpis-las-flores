-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 02b · USUARIOS (plantilla)
-- Ejecutar después de 02_datos_iniciales.sql.
-- Las contraseñas se guardan cifradas con bcrypt (fn_hash_password).
-- PLANTILLA: copia este archivo como 02b_usuarios.sql, reemplaza cada
-- 'CAMBIAR_CONTRASENA' por la contraseña real y ejecútalo en Supabase.
-- El archivo 02b_usuarios.sql está en .gitignore y no se sube.
-- =====================================================================

-- ---------------------------------------------------------------------
insert into usuarios (usuario, nombre, cargo, area_id, rol, password_hash)
select v.usuario, v.nombre, v.cargo, a.id, v.rol::rol_usuario, fn_hash_password(v.pass)
from (values
  ('Gerencia General', 'Gerencia General',   'Gerente General',          null,            'gerencia',       'CAMBIAR_CONTRASENA'),
  ('Ventas',           'Ventas',             'Responsable de Ventas',    'ventas',        'area',           'CAMBIAR_CONTRASENA'),
  ('Marketing',        'Marketing',          'Responsable de Marketing', 'marketing',     'area',           'CAMBIAR_CONTRASENA'),
  ('Sistemas',         'Sistemas',           'Jefe de Sistemas',         'sistemas',      'sistemas',       'CAMBIAR_CONTRASENA'),
  ('Inocuidad',        'Inocuidad',          'Responsable de Inocuidad', 'inocuidad',     'area',           'CAMBIAR_CONTRASENA'),
  ('Producción',       'Producción',         'Jefe de Producción',       'produccion',    'area',           'CAMBIAR_CONTRASENA'),
  ('Contabilidad',     'Contabilidad',       'Contador(a)',              'contabilidad',  'area',           'CAMBIAR_CONTRASENA'),
  ('Administración',   'Administración',     'Administrador(a)',         'administracion','administracion', 'CAMBIAR_CONTRASENA'),
  ('Logística',        'Logística',          'Jefe de Logística',        'logistica',     'area',           'CAMBIAR_CONTRASENA'),
  ('Chef ejecutivo',   'Chef ejecutivo',     'Chef Ejecutivo',           'chef',          'area',           'CAMBIAR_CONTRASENA')
) as v(usuario, nombre, cargo, area, rol, pass)
left join areas a on a.slug = v.area;
