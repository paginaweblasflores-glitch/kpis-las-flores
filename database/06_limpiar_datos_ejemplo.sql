-- Limpieza operativa conservando catálogo, usuarios y configuración.
-- Elimina registros mensuales, valores, auditoría y datos de demostración.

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
