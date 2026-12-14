-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 26 · INOCUIDAD · Periodo de la inspección (Desde – Hasta)
-- La hoja guarda desde qué día hasta qué día fue la inspección:
--   desde            : primer día (nuevo)
--   fecha_inspeccion : último día («Hasta»); con esa fecha cuenta en los indicadores
--   semana_inicio    : lunes de la semana en que termina (una hoja por semana)
--
-- Solo agrega una columna. No cambia ni borra datos. Seguro de ejecutar varias veces.
-- =====================================================================

alter table inocuidad_inspeccion add column if not exists desde date;

notify pgrst, 'reload schema';

-- Verificación
select id, desde, fecha_inspeccion as hasta from inocuidad_inspeccion order by fecha_inspeccion desc;
