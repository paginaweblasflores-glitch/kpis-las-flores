-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 09 · EVIDENCIAS: ACEPTAR IMÁGENES ADEMÁS DE PDF
-- El almacenamiento privado «evidencias» acepta PDF e imágenes JPG, PNG y WebP
-- (fotos y capturas), de hasta 20 MB cada archivo.
-- Seguro de ejecutar varias veces; no borra archivos.
-- =====================================================================

update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    file_size_limit = 20971520
where id = 'evidencias';
