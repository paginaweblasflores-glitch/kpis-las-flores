-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 09 · EVIDENCIAS: ACEPTAR IMÁGENES Y EXCEL ADEMÁS DE PDF
-- El almacenamiento privado «evidencias» acepta PDF, Excel e imágenes JPG, PNG y WebP
-- (fotos y capturas), de hasta 20 MB cada archivo.
-- Seguro de ejecutar varias veces; no borra archivos.
-- =====================================================================

update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'],
    file_size_limit = 20971520
where id = 'evidencias';
