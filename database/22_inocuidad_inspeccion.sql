-- =====================================================================
-- CORPORACIÓN LAS FLORES · GESTIÓN CORPORATIVA
-- 22 · INOCUIDAD · Inspección semanal consolidada y hallazgos
-- Módulo traído de Gestión Corporativa. Lo que se llena aquí alimenta solo
-- los indicadores de Inocuidad (Inspecciones, Registros conformes, Hallazgos):
-- la app crea sus registros en «movimientos» y guarda aquí el enlace.
--
-- Solo agrega tablas nuevas (prefijo inocuidad_). No cambia ni borra nada que
-- ya exista. Seguro de ejecutar varias veces.
--
-- inocuidad_checklist_punto : los 28 puntos del checklist (BPM, PHS o Seguridad)
-- inocuidad_inspeccion      : una hoja por negocio y semana (marcas C/NC/NA/NV)
-- inocuidad_hallazgo        : hallazgos de la hoja (acción, responsable, plazo, cierre)
-- =====================================================================

-- 1. PUNTOS DEL CHECKLIST ------------------------------------------------
create table if not exists inocuidad_checklist_punto (
  numero  smallint primary key check (numero > 0),
  seccion text not null check (seccion in ('general', 'especifico')),
  texto   text not null check (length(trim(texto)) between 3 and 300),
  plan    text not null check (plan in ('BPM', 'PHS', 'SEG')),   -- a qué cuenta en «Registros conformes»
  activo  boolean not null default true
);

insert into inocuidad_checklist_punto (numero, seccion, plan, texto) values
  ( 1, 'general',    'PHS', 'Pisos, paredes, mesas y superficies limpios e íntegros.'),
  ( 2, 'general',    'PHS', 'Lavaderos, desagües y puntos de agua limpios y operativos.'),
  ( 3, 'general',    'PHS', 'Utensilios, recipientes y equipos limpios y protegidos.'),
  ( 4, 'general',    'BPM', 'Uniforme completo y limpio; cabello protegido.'),
  ( 5, 'general',    'BPM', 'Manos y uñas limpias; lavado de manos oportuno.'),
  ( 6, 'general',    'BPM', 'Ausencia de objetos personales contaminantes; buenas prácticas.'),
  ( 7, 'general',    'BPM', 'Recepción: integridad, vencimiento y condiciones de materias primas.'),
  ( 8, 'general',    'BPM', 'Alimentos protegidos, rotulados y separados del piso.'),
  ( 9, 'general',    'BPM', 'Rotación aplicada; sin productos vencidos o sin identificación.'),
  (10, 'general',    'BPM', 'Crudos separados de cocidos; prevención de contaminación cruzada.'),
  (11, 'general',    'PHS', 'Refrigeradoras y congeladoras operativas, limpias y sin sobrecarga.'),
  (12, 'general',    'BPM', 'Temperaturas registradas; desviaciones atendidas.'),
  (13, 'general',    'PHS', 'Productos químicos separados de alimentos y utensilios.'),
  (14, 'general',    'PHS', 'Residuos retirados; contenedores limpios y adecuados.'),
  (15, 'general',    'PHS', 'Sin evidencia de plagas; zonas húmedas y puntos de ingreso revisados.'),
  (16, 'especifico', 'PHS', 'Cocina: superficies y utensilios desinfectados entre actividades.'),
  (17, 'especifico', 'BPM', 'Cocina: puca y alimentos calientes protegidos; control de tiempo y temperatura.'),
  (18, 'especifico', 'SEG', 'Azafates: mesas sin bordes filosos ni grietas.'),
  (19, 'especifico', 'BPM', 'Azafates: vajilla limpia separada de la sucia; despacho protegido.'),
  (20, 'especifico', 'BPM', 'Karaoke: reducciones por sabor, rotuladas, protegidas y en rotación.'),
  (21, 'especifico', 'PHS', 'Karaoke: licuadoras (vaso, tapa, cuchillas y juntas) limpias.'),
  (22, 'especifico', 'PHS', 'Karaoke: mesas, utensilios de bebidas y postres limpios; alimentos protegidos.'),
  (23, 'especifico', 'BPM', 'Registros diarios de BPM y PHS completos y firmados.'),
  (24, 'especifico', 'PHS', 'Registros de apertura, cierre y limpieza revisados.'),
  (25, 'especifico', 'PHS', 'Control de agua y cloro documentado según programa.'),
  (26, 'especifico', 'SEG', 'Fallas de equipos e infraestructura reportadas y atendidas.'),
  (27, 'especifico', 'SEG', 'Hallazgos anteriores: correcciones comprobadas y pendientes comunicados.'),
  (28, 'especifico', 'SEG', 'Condiciones de seguridad: extintores accesibles, señalización y riesgos reportados.')
on conflict (numero) do nothing;

-- 2. INSPECCIÓN SEMANAL ----------------------------------------------------
-- respuestas: { "1": { "cocina": "C", "azafate": "NC", "karaoke": "NA", "obs_zona": { "cocina": "texto" } }, ... }
create table if not exists inocuidad_inspeccion (
  id               uuid primary key default gen_random_uuid(),
  empresa_id       integer not null references empresas(id) on delete restrict,
  semana_inicio    date not null check (extract(isodow from semana_inicio) = 1),   -- lunes
  fecha_inspeccion date not null,
  inspector        text check (length(inspector) <= 120),
  respuestas       jsonb not null default '{}'::jsonb check (jsonb_typeof(respuestas) = 'object'),
  responsables     jsonb not null default '{}'::jsonb check (jsonb_typeof(responsables) = 'object'),  -- {cocina, azafate, karaoke}
  control_mof      jsonb not null default '{}'::jsonb check (jsonb_typeof(control_mof) = 'object'),   -- {itse, extintores, fumigacion, salud, primeros_auxilios}
  observaciones    text check (length(observaciones) <= 3000),
  completa         boolean not null default false,        -- todas las casillas marcadas
  -- Registros que la hoja creó en los indicadores (se actualizan al guardar)
  mov_inspecciones uuid references movimientos(id) on delete set null,
  mov_registros    uuid references movimientos(id) on delete set null,
  mov_hallazgos    uuid references movimientos(id) on delete set null,
  creado_por       uuid references usuarios(id) on delete set null,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  unique (empresa_id, semana_inicio)
);
create index if not exists ix_inocuidad_inspeccion_semana on inocuidad_inspeccion (empresa_id, semana_inicio desc);

-- 3. HALLAZGOS ---------------------------------------------------------------
create table if not exists inocuidad_hallazgo (
  id             uuid primary key default gen_random_uuid(),
  inspeccion_id  uuid not null references inocuidad_inspeccion(id) on delete cascade,
  empresa_id     integer not null references empresas(id) on delete restrict,
  punto_numero   smallint references inocuidad_checklist_punto(numero) on delete set null,
  zonas          text[] not null default '{}' check (zonas <@ array['cocina','azafate','karaoke']),
  zona_texto     text check (length(zona_texto) <= 120),
  hallazgo       text not null check (length(trim(hallazgo)) between 1 and 1000),
  accion         text check (length(accion) <= 1000),
  responsable    text check (length(responsable) <= 120),
  plazo          text check (length(plazo) <= 60),
  estado         text not null default 'pendiente' check (estado in ('pendiente', 'en_atencion', 'solucionado')),
  cerrado_en     date,                                   -- fecha en que se marcó «Solucionado»
  orden          smallint not null default 0,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists ix_inocuidad_hallazgo_inspeccion on inocuidad_hallazgo (inspeccion_id, orden);
create index if not exists ix_inocuidad_hallazgo_estado on inocuidad_hallazgo (empresa_id, estado);

-- 4. PERMISOS: como el resto del sistema, solo el servidor (service_role) lee y escribe
alter table inocuidad_checklist_punto enable row level security;
alter table inocuidad_inspeccion      enable row level security;
alter table inocuidad_hallazgo        enable row level security;
revoke all on inocuidad_checklist_punto, inocuidad_inspeccion, inocuidad_hallazgo from anon, authenticated;
grant select, insert, update, delete on inocuidad_checklist_punto, inocuidad_inspeccion, inocuidad_hallazgo to service_role;

-- Verificación
select (select count(*) from inocuidad_checklist_punto) as puntos_del_checklist,
       (select count(*) from inocuidad_inspeccion) as inspecciones;
