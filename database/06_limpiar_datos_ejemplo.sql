-- =====================================================================
-- ⚠ ATENCIÓN: BORRA TODOS LOS REPORTES, VALORES E HISTORIAL. NO SE PUEDE DESHACER.
-- Úsalo UNA sola vez, para quitar los datos de demostración antes de empezar
-- a registrar datos reales. Si ya hay datos reales, también los borra.
-- Conserva empresas, áreas, indicadores, metas, usuarios y responsables.
-- (Los PDF de evidencia del almacenamiento no se borran con este script.)
-- =====================================================================

begin;

alter table registro_valores disable trigger trg_valores_bloqueo;

delete from auditoria;
delete from registro_valores;
delete from registros;

alter table registro_valores enable trigger trg_valores_bloqueo;

update usuarios
set ultimo_acceso = null
where ultimo_acceso is not null;

commit;
