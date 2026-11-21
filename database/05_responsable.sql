-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 05 · RESPONSABLE DESIGNADO POR ÁREA
-- Cada cuenta de área guarda la persona designada para llenar los datos
-- (p. ej. en Sistemas, «Joel»). Se puede cambiar cuando se designe a otra.
-- Seguro de ejecutar varias veces; no borra datos.
-- =====================================================================

alter table usuarios add column if not exists responsable text;
