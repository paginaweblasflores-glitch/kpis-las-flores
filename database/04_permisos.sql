-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 04 · PERMISOS DEL SERVIDOR (service_role)
-- Ejecutar si la app muestra "permission denied for table ...".
-- Es seguro ejecutarlo varias veces; no borra datos.
-- (Ya está incluido en 01_esquema.sql para instalaciones nuevas.)
-- =====================================================================

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

grant execute on function fn_hash_password(text)            to service_role;
grant execute on function fn_login(uuid, text)               to service_role;
grant execute on function fn_cambiar_password(uuid, text)    to service_role;
grant execute on function fn_verificar_password(uuid, text)  to service_role;
