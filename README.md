# KPIs Las Flores

Sistema de reporte mensual de KPIs de **Corporación Las Flores S.A.C.**
(Restaurante Las Flores · Hotel Umaru · Restobar Mamina).

Cada área registra solo sus datos; el sistema calcula variaciones, porcentajes, gráficos de 12 meses, alertas y el consolidado para Gerencia.

**Tecnología:** Next.js 16 (React 19) · Supabase (PostgreSQL) · Tailwind CSS 4 · Recharts · ExcelJS / jsPDF.

## Puesta en marcha

1. **Base de datos.** En Supabase → *SQL Editor*, ejecuta en este orden:
   - `database/01_esquema.sql`: tablas, seguridad (RLS) y funciones de contraseña
   - `database/02_datos_iniciales.sql`: empresas, áreas, 29 indicadores y metas propuestas
   - `database/02b_usuarios.sql`: usuarios y contraseñas. **No está en el repositorio.** Créalo copiando `database/02b_usuarios.ejemplo.sql` y reemplaza cada `CAMBIAR_CONTRASENA` por la contraseña real
   - `database/03_datos_demo.sql`: *(opcional)* datos de ejemplo de enero a octubre de 2026
   - `database/05_responsable.sql`: responsable designado por área (si ya tenías la base creada antes de este cambio)
   - `database/07_evidencias.sql`: bucket privado para cargar evidencias (PDF e imágenes)
   - `database/08_avisos.sql`: avisos vistos por usuario (campana)
   - `database/09_evidencias_imagenes.sql`: si ya tenías el bucket de solo PDF, habilita imágenes
   - `database/10_registro_diario.sql`: Ventas y Marketing registran por día (tabla `movimientos`, LlamaFood)
   - `database/11_publicidad_redes.sql`: cada publicidad con título y monto por red (Facebook, Instagram, TikTok)
   - `database/12_registro_diario_todas.sql`: todas las áreas registran por día, con un Guardar por indicador
   - `database/13_periodo_llamafood.sql`: LlamaFood por periodo elegido (desde – hasta)
   - `database/14_seguimiento_proyectos.sql`: seguimiento de proyectos y actividades con diagrama de Gantt
   - `database/15_sistemas_inocuidad.sql`: Sistemas e Inocuidad según las reuniones del 01/12 y 02/12
   - `database/16_logistica.sql`: Logística según la reunión del 02/12 y su MOF
   - `database/20_seguidores_redes_dias.sql`: agrega una casilla opcional de días para cada red en Seguidores en redes (ejecutar después de las migraciones existentes)

   > Si la app muestra *permission denied for table*, ejecuta `database/04_permisos.sql` (no borra datos).
   >
   > `01_esquema.sql` borra y vuelve a crear las tablas. No lo ejecutes otra vez cuando ya tengas datos reales.

2. **Credenciales.** Completa el archivo `.env` (Supabase → *Project Settings → API*):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`: es secreta y solo la usa el servidor
   - `SESSION_SECRET`: ya viene generada

3. **Ejecutar**
   ```powershell
   npm install
   npm run dev
   ```
   Abre http://localhost:3000

## Evidencias PDF

Cada indicador acepta hasta 10 evidencias: archivos PDF o imágenes JPG, PNG y WebP (máximo 20 MB cada uno) y/o enlaces `https://` (Drive, CRM, POS…). Se exige al menos una evidencia para enviar los datos de un bloque.

El bucket privado `evidencias` se crea con `database/07_evidencias.sql`; ejecútalo en Supabase antes de habilitar cargas.

Para reducir el tamaño sin recomprimir imágenes ni modificar el contenido, instala [qpdf](https://qpdf.sourceforge.io/) y ejecuta:

```powershell
npm run comprimir:pdf -- "C:\ruta\documento.pdf"
```

El comando genera `documento-optimizado.pdf` solo si queda más pequeño. La compresión es sin pérdida; el original no se modifica. qpdf reescribe la estructura del PDF, por lo que las firmas digitales existentes pueden dejar de ser válidas.

## Usuarios y roles

| Usuario | Rol |
|---|---|
| Gerencia General | Ve todo, aprueba metas y semáforos |
| Administración | Registra su área y **valida** los cierres de todas las áreas |
| Sistemas | Registra su área y administra usuarios (no altera cifras aprobadas) |
| Ventas, Marketing, Inocuidad, Producción, Contabilidad, Logística, Chef ejecutivo | Registran solo su área |

Las contraseñas se entregan por un canal interno (no están en el repositorio) y se guardan cifradas con bcrypt. Solo Sistemas puede cambiarlas, en *Configuración → Usuarios*.

Cada cuenta de área tiene un **responsable designado**, la persona que llena los datos (por ejemplo, en Sistemas, «Joel»). Se escribe y se guarda una sola vez en *Registrar datos → Tu reporte*, y se puede cambiar cuando se designe a otra persona.

## Flujo

1. **Ingresar**: con usuario y contraseña.
2. **Registrar**: el usuario elige la empresa y el mes, completa los bloques y la evidencia, y guarda como *Borrador* o lo *Envía*.
3. **Validar**: Administración puede *Validar* el registro u *Observarlo* (lo devuelve al área). Las cifras validadas quedan bloqueadas.
4. **Visualizar**: panel, indicadores por área, comparativo entre empresas, avisos y reportes en Excel/PDF.

## Reglas de cálculo

- Variación = actual − anterior. Crecimiento = (actual / anterior − 1) × 100.
- Si no existe el mes anterior o su valor es 0, el sistema muestra **«No calculable»**.
- Un campo vacío significa **pendiente de reporte**. Un 0 es un valor comprobado.
- Los semáforos solo se muestran cuando Gerencia aprueba la meta.
