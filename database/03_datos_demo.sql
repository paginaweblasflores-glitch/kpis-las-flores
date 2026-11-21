-- =====================================================================
-- CORPORACIÓN LAS FLORES · SISTEMA DE REPORTE MENSUAL DE KPIs
-- 03 · DATOS DE DEMOSTRACIÓN (OPCIONAL)
-- Genera enero–octubre 2026 para las tres empresas, con algunos meses
-- pendientes y por validar, para revisar paneles, gráficos y alertas.
-- Para borrarlos:  delete from registros;  delete from auditoria;
-- =====================================================================

do $$
declare
  e record; a record; i record;
  m int; v_reg uuid; f numeric; r numeric; t numeric; v jsonb;
  v_estado estado_registro;
  v_admin uuid := (select id from usuarios where rol = 'administracion' limit 1);
begin
  for e in select * from empresas loop
    -- tamaño relativo de cada negocio
    f := case e.slug when 'las-flores' then 1.0 when 'umaru' then 0.75 else 0.45 end;

    for m in 1..10 loop
      for a in select * from areas order by orden loop

        -- huecos intencionales: reportes de octubre aún no presentados
        continue when m = 10 and a.slug in ('chef', 'contabilidad');
        continue when m = 10 and e.slug = 'mamina' and a.slug in ('inocuidad', 'logistica');

        v_estado := case
          when m <= 8 then 'validado'
          when m = 9 and a.slug in ('marketing', 'sistemas') then 'observado'
          when m = 9 then 'validado'
          else 'enviado' end;

        insert into registros (empresa_id, area_id, anio, mes, estado, responsable, fecha_envio,
                               creado_por, observacion)
        values (e.id, a.id, 2026, m, 'enviado',
                (select nombre from usuarios where area_id = a.id limit 1),
                make_timestamptz(2026, m, 1, 9, 0, 0, 'America/Lima') + interval '1 month 3 days',
                (select id from usuarios where area_id = a.id limit 1),
                case when v_estado = 'observado' then 'Adjuntar evidencia del origen del dato.' end)
        returning id into v_reg;

        for i in select * from indicadores where area_id = a.id loop
          r := (abs(hashtext(e.slug || i.codigo || m)) % 1000) / 1000.0;   -- 0..1 determinístico
          t := 1 + (m - 1) * 0.035;                                          -- tendencia de crecimiento

          v := case i.codigo
            when 'ventas_generadas'   then jsonb_build_object('valor', round(185000 * f * t * (0.9 + r * 0.2)))
            when 'clientes_crm'       then jsonb_build_object('valor', round(2400 * f + m * 140 * f + r * 60))
            when 'convenios'          then jsonb_build_object('valor', floor(r * 4)::int)
            when 'satisfaccion_postventa' then
              case when e.slug = 'umaru'
                then jsonb_build_object('pos_salon', round(120 * f * (0.82 + r * 0.15)), 'resp_salon', round(120 * f),
                                        'pos_delivery', null, 'resp_delivery', null)
                else jsonb_build_object('pos_salon', round(180 * f * (0.84 + r * 0.14)), 'resp_salon', round(180 * f),
                                        'pos_delivery', round(60 * f * (0.75 + r * 0.2)), 'resp_delivery', round(60 * f)) end
            when 'seguidores_redes'   then jsonb_build_object(
                                           'facebook',  round(18000 * f + m * 420 * f + r * 120),
                                           'instagram', round(9500 * f + m * 610 * f + r * 150),
                                           'tiktok',    round(3000 * f + m * 900 * f + r * 300))
            when 'visitas_web'        then jsonb_build_object('valor', round(4200 * f * t * (0.85 + r * 0.3)))
            when 'tripadvisor'        then jsonb_build_object(
                                           'calificacion', round((4.3 + r * 0.5)::numeric, 1),
                                           'posicion', greatest(1, round((14 - m * 0.8) * (1 + (1 - f)) + r * 3)),
                                           'total', 180)
            when 'publicidad_pagada'  then jsonb_build_object('presupuesto', round(1200 * f), 'gastado', round(1200 * f * (0.8 + r * 0.25)))
            when 'incidencias'        then jsonb_build_object('abiertos', round(22 * f + r * 8), 'resueltos', round(20 * f + r * 8))
            when 'entregables'        then jsonb_build_object('planificadas', 12, 'finalizadas', 8 + floor(r * 5)::int)
            when 'nuevas_funciones'   then jsonb_build_object('valor', 1 + floor(r * 4)::int)
            when 'inspecciones'       then jsonb_build_object('programadas', 8, 'realizadas', 6 + floor(r * 3)::int)
            when 'registros_conformes' then jsonb_build_object('revisados', round(90 * f), 'conformes', round(90 * f * (0.86 + r * 0.13)))
            when 'hallazgos'          then jsonb_build_object('abiertos', 3 + floor(r * 6)::int, 'resueltos', 2 + floor(r * 6)::int)
            when 'capacitaciones_inocuidad' then jsonb_build_object('previstas', 4, 'ejecutadas', 2 + floor(r * 3)::int)
            when 'mermas'             then jsonb_build_object('valor', round(5200 * f * (0.8 + r * 0.45)))
            when 'platos_producidos'  then jsonb_build_object('valor', round(9800 * f * t * (0.9 + r * 0.2)))
            when 'gastos_operativos'  then jsonb_build_object('valor', round(38000 * f * (0.92 + r * 0.16)))
            when 'obligaciones'       then jsonb_build_object('exigibles', 6, 'presentadas', case when r > 0.15 then 6 else 5 end)
            when 'costo_personal'     then jsonb_build_object('valor', round(52000 * f * (0.97 + r * 0.06)))
            when 'acciones_mejora'    then jsonb_build_object('acordadas', 10, 'cerradas', 6 + floor(r * 5)::int)
            when 'reclamos'           then jsonb_build_object('abiertos', round(9 * f + r * 4), 'resueltos', round(8 * f + r * 4))
            when 'compras_sustentadas' then jsonb_build_object('valor', round(68000 * f * t * (0.9 + r * 0.2)))
            when 'requerimientos_tiempo' then jsonb_build_object('vencimiento', round(60 * f), 'atendidos', round(60 * f * (0.85 + r * 0.15)))
            when 'quiebres_stock'     then jsonb_build_object('valor', floor(r * 5)::int)
            when 'recetas_estandarizadas' then jsonb_build_object('previstas', 10, 'aprobadas', 7 + floor(r * 4)::int)
            when 'controles_calidad'  then jsonb_build_object('muestreados', 40, 'conformes', 35 + floor(r * 6)::int)
            when 'capacitacion_cocina' then jsonb_build_object('previstas', 3, 'ejecutadas', 2 + floor(r * 2)::int)
            else '{}'::jsonb end;

          insert into registro_valores (registro_id, indicador_id, valores, evidencia)
          values (v_reg, i.id, v, 'https://drive.google.com/demo/' || e.slug || '/' || i.codigo || '/2026-' || lpad(m::text, 2, '0'));
        end loop;

        if v_estado <> 'enviado' then
          update registros
             set estado = v_estado,
                 validado_por = case when v_estado = 'validado' then v_admin end,
                 validado_en  = case when v_estado = 'validado' then fecha_envio + interval '2 days' end
           where id = v_reg;
        end if;

        insert into auditoria (registro_id, usuario_id, accion, detalle, creado_en)
        values (v_reg, (select creado_por from registros where id = v_reg), 'enviado',
                jsonb_build_object('demo', true), make_timestamptz(2026, m, 1, 9, 0, 0, 'America/Lima') + interval '1 month 3 days');
        if v_estado in ('validado', 'observado') then
          insert into auditoria (registro_id, usuario_id, accion, detalle, creado_en)
          values (v_reg, v_admin, v_estado::text, jsonb_build_object('demo', true),
                  make_timestamptz(2026, m, 1, 9, 0, 0, 'America/Lima') + interval '1 month 5 days');
        end if;
      end loop;
    end loop;
  end loop;
end $$;
