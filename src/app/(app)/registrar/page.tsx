import { estadosRevision } from "@/lib/revision";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, History } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { crearLector, obtenerCatalogo, obtenerDataset, registroDe } from "@/lib/data";
import { leerPeriodo, param, type SearchParams } from "@/lib/periodo";
import { MESES, MESES_CORTOS, fmtFecha, periodoLabel, ultimosMeses } from "@/lib/format";
import { puedeRegistrar } from "@/lib/permisos";
import { db } from "@/lib/supabase";
import { AreaIcon } from "@/components/iconos";
import { Card, PageHeader, cx, estadoDot, estadoLabel } from "@/components/ui";
import { RegistroForm, type Historico } from "./registro-form";
import { ElegirNegocio } from "./elegir-negocio";
import { MesVisible } from "./mes-visible";
import { RegistroDiario } from "./registro-diario";
import { SelectorFecha } from "@/components/selector-fecha";
import { SeguimientoProyectos } from "./seguimiento-proyectos";
import { esDiaria, hoyLima, paraEmpresa, partesFecha, semanaDe, usaHistorial } from "@/lib/diario";
import type { Auditoria, Movimiento, Valores } from "@/lib/types";
import { INDICADORES_DEL_MODULO } from "@/lib/modulos";

export const metadata = { title: "Registrar datos" };

export default async function RegistrarPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { anio, mes } = leerPeriodo(sp);
  const u = await requerirUsuario();
  if (!puedeRegistrar(u)) redirect("/");

  const [cat, empresaSel] = await Promise.all([obtenerCatalogo(), empresaSeleccionada()]);
  const area = cat.areas.find((a) => a.id === u.area_id)!;
  const empresa = cat.empresas.find((e) => e.slug === empresaSel) ?? null;
  // Los indicadores que llena el módulo del área (inspecciones, vencimientos…) no se registran a mano
  const inds = cat.indicadores.filter((i) => i.area_id === area.id && !INDICADORES_DEL_MODULO.includes(i.codigo));
  if (!inds.length) redirect(`/areas/${area.slug}`);

  // Ventas y Marketing: registro diario, cada indicador por separado
  if (esDiaria(area)) return <RegistrarDiario area={area} empresa={empresa} empresas={cat.empresas} inds={inds} sp={sp} />;

  const [dsPropio, dsPublico] = await Promise.all([
    obtenerDataset(true, u.area_id ?? undefined),
    obtenerDataset(), // todas las áreas: «% sobre ventas» y «% sobre insumos» usan datos de Ventas y Logística
  ]);

  const ahora = new Date();
  const limite = ahora.getFullYear() * 12 + ahora.getMonth() + 1;

  const encabezado = (
    <PageHeader
      title="Registrar datos"
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <AreaIcon icono={area.icono} className="h-4 w-4 text-brand" /> {area.nombre}
          </span>
          <span className="text-faint">/</span>
          <span>{periodoLabel(anio, mes)}</span>
        </span>
      }
    />
  );

  // Sin negocio activo: se elige una sola vez y queda activo en todo el sistema.
  if (!empresa) {
    return (
      <div className="w-full">
        {encabezado}
        <ElegirNegocio
          empresas={cat.empresas.map((e) => ({
            slug: e.slug,
            nombre: e.nombre,
            icono: e.icono,
            color: e.color,
            estado: registroDe(dsPropio, e.id, area.id, anio, mes)?.estado ?? null,
          }))}
          periodo={periodoLabel(anio, mes)}
        />
      </div>
    );
  }

  const registro = registroDe(dsPropio, empresa.id, area.id, anio, mes);
  const valoresActuales: Record<number, { valores: Valores; evidencia: string; nota: string }> = {};
  for (const ind of inds) {
    const v = registro ? dsPropio.valPorClave.get(`${registro.id}|${ind.id}`) : undefined;
    valoresActuales[ind.id] = { valores: v?.valores ?? {}, evidencia: v?.evidencia ?? "", nota: v?.nota ?? "" };
  }

  // Historial para la vista previa de cálculos (meses anteriores + indicadores de referencia)
  const codigos = new Set(inds.map((i) => i.codigo));
  for (const i of inds) if (i.referencia_codigo) codigos.add(i.referencia_codigo);
  const historico: Historico = {};
  const leerPropio = crearLector(cat, dsPropio, empresa.id);
  const leerPublico = crearLector(cat, dsPublico, empresa.id);
  for (const codigo of codigos) {
    const esPropio = inds.some((i) => i.codigo === codigo);
    historico[codigo] = {};
    for (const m of ultimosMeses(anio, mes, 60)) {
      if (esPropio && m.anio === anio && m.mes === mes) continue; // el mes actual viene del formulario
      const pt = (esPropio ? leerPropio : leerPublico)(codigo, m.anio, m.mes);
      if (pt) historico[codigo][`${m.anio}-${m.mes}`] = pt.valores;
    }
  }

  let auditoria: (Auditoria & { usuario: string })[] = [];
  if (registro) {
    const { data } = await db()
      .from("auditoria")
      .select("*, usuarios(nombre)")
      .eq("registro_id", registro.id)
      .order("creado_en", { ascending: false })
      .limit(20);
    auditoria = (data ?? []).map((a) => ({ ...a, usuario: a.usuarios?.nombre ?? "—" }));
  }

  // Un reporte enviado queda bloqueado mientras Administración lo revisa; solo se edita si lo observan.
  const editable = !registro || registro.estado === "borrador" || registro.estado === "observado";

  // Persona designada para llenar los datos del área (columna opcional: database/05_responsable.sql)
  const { data: cuenta, error: errCuenta } = await db().from("usuarios").select("responsable").eq("id", u.id).maybeSingle();
  const designado: string = errCuenta ? "" : (cuenta?.responsable ?? "");
  const futuro = anio * 12 + mes > limite;
  const href = (a: number, m: number) => `/registrar?anio=${a}&mes=${m}`;

  return (
    <div className="w-full">
      {encabezado}

      {/* Contexto: negocio activo (definido en el menú) + periodo */}
      <Card className="mb-6 overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 sm:gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-white sm:h-12 sm:w-12">
            {empresa.icono && <Image src={empresa.icono} alt="" width={40} height={40} className="h-8 w-8 object-contain sm:h-9 sm:w-9" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-semibold leading-snug text-ink sm:text-[18px]">{empresa.nombre}</p>
          </div>
          {/* Año: control segmentado (no es un campo) */}
          <div className="flex shrink-0 items-center" role="group" aria-label="Año">
            <Link href={href(anio - 1, mes)} aria-label="Año anterior" className="grid h-9 w-9 place-items-center rounded-full text-brand hover:bg-brand-50">
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-[52px] text-center text-[16px] font-bold tabular text-ink">{anio}</span>
            <Link
              href={anio + 1 > ahora.getFullYear() ? "#" : href(anio + 1, mes)}
              aria-disabled={anio + 1 > ahora.getFullYear()}
              aria-label="Año siguiente"
              className={cx("grid h-9 w-9 place-items-center rounded-full text-brand hover:bg-brand-50", anio + 1 > ahora.getFullYear() && "pointer-events-none opacity-30")}
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Meses como nichos del retablo: celdas hundidas; el mes elegido lleva un alféizar de oro */}
        <nav
          aria-label="Mes del reporte"
          className="overflow-x-auto border-y border-line-2 bg-tint [mask-image:linear-gradient(to_right,transparent,black_28px,black_calc(100%-28px),transparent)] lg:[mask-image:none]"
        >
          <ol className="flex min-w-max divide-x divide-line-2 lg:grid lg:min-w-0 lg:grid-cols-12">
            {MESES.map((nombre, i) => {
              const m = i + 1;
              const r = registroDe(dsPropio, empresa.id, area.id, anio, m);
              const fut = anio * 12 + m > limite;
              const activo = m === mes;
              return (
                <li key={m} className="w-[74px] shrink-0 lg:w-auto">
                  <Link
                    href={fut ? "#" : href(anio, m)}
                    aria-current={activo ? "page" : undefined}
                    aria-disabled={fut}
                    title={fut ? "Mes futuro" : `${nombre}: ${estadoLabel(r?.estado ?? null)}`}
                    className={cx(
                      "relative flex flex-col items-center gap-1.5 py-3 transition",
                      activo
                        ? "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-line)]"
                        : fut
                          ? "pointer-events-none text-faint"
                          : "text-ink-2 hover:bg-white/70",
                    )}
                  >
                    <span className={cx("text-[14px]", activo ? "font-bold" : "font-medium")}>{MESES_CORTOS[i]}</span>
                    {!fut ? <span className={cx("h-2 w-2 rounded-full", estadoDot(r?.estado ?? null))} /> : <span className="h-2 w-2" />}
                    {activo && <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-gold" />}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
        <MesVisible />
        <div className="hidden flex-wrap gap-x-5 gap-y-1 px-5 py-2.5 text-[13px] text-muted sm:flex">
          {(["validado", "enviado", "observado", "borrador", null] as const).map((e) => (
            <span key={String(e)} className="inline-flex items-center gap-1.5">
              <span className={cx("h-2 w-2 rounded-full", estadoDot(e))} /> {estadoLabel(e)}
            </span>
          ))}
        </div>
      </Card>

      {futuro ? (
        <Card className="p-10 text-center text-[14px] text-ink-2">No se pueden registrar meses futuros. Elige un mes anterior.</Card>
      ) : (
        <RegistroForm
          key={`${empresa.id}-${anio}-${mes}`}
          empresa={{ id: empresa.id, nombre: empresa.nombre, color: empresa.color }}
          areaId={area.id}
          anio={anio}
          mes={mes}
          indicadores={inds}
          referencias={cat.indicadores.filter((i) => codigos.has(i.codigo) && i.area_id !== area.id)}
          iniciales={valoresActuales}
          historico={historico}
          responsableInicial={editable ? designado || registro?.responsable || "" : registro?.responsable ?? ""}
          responsableDesignado={designado}
          estado={registro?.estado ?? null}
          observacion={registro?.observacion ?? null}
          fechaEnvio={registro?.fecha_envio ? fmtFecha(registro.fecha_envio, true) : null}
          editable={editable}
        />
      )}

      {auditoria.length > 0 && (
        <Card className="mt-8">
          <div className="flex items-center gap-2 border-b border-line-2 px-5 py-3.5">
            <History className="h-4 w-4 text-brand" />
            <h2 className="text-[16px] font-semibold text-ink">Historial de cambios y aprobación</h2>
          </div>
          <ul className="divide-y divide-line-2">
            {auditoria.map((a) => {
              const cambios = (a.detalle as { cambios?: { indicador: string; campo: string; antes: number | null; despues: number | null }[] } | null)?.cambios ?? [];
              const motivo = (a.detalle as { motivo?: string } | null)?.motivo;
              return (
                <li key={a.id} className="px-5 py-3 text-[14px]">
                  <p className="text-ink">
                    <span className="font-semibold capitalize">{a.accion.replace("_", " ")}</span> · {a.usuario}{" "}
                    <span className="text-muted">· {fmtFecha(a.creado_en, true)}</span>
                  </p>
                  {motivo && <p className="mt-0.5 text-ink-2">Motivo: {motivo}</p>}
                  {cambios.length > 0 && (
                    <p className="mt-0.5 text-[13px] text-muted">
                      {cambios
                        .slice(0, 6)
                        .map((c) => `${c.indicador} · ${c.campo}: ${c.antes ?? "vacío"} → ${c.despues ?? "vacío"}`)
                        .join(" | ")}
                      {cambios.length > 6 ? ` | +${cambios.length - 6} cambios` : ""}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

type Cat = Awaited<ReturnType<typeof obtenerCatalogo>>;

async function RegistrarDiario({
  area,
  empresa,
  empresas,
  inds,
  sp,
}: {
  area: Cat["areas"][number];
  empresa: Cat["empresas"][number] | null;
  empresas: Cat["empresas"];
  inds: Cat["indicadores"];
  sp: Awaited<SearchParams>;
}) {
  const hoy = hoyLima();
  // Fecha a registrar: por defecto hoy; se puede elegir cualquier día pasado
  const pedida = param(sp, "fecha");
  const fecha = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) && pedida <= hoy && pedida >= "2020-01-01" ? pedida : hoy;
  const { anio, mes, dia } = partesFecha(fecha);
  const fechaTexto = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(anio, mes - 1, dia)))
    .replace(",", "");

  const migas = (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
        <AreaIcon icono={area.icono} className="h-4 w-4 text-brand" /> {area.nombre}
      </span>
      {empresa && (
        <>
          <span className="text-faint">/</span>
          <span>{empresa.nombre}</span>
        </>
      )}
      <span className="text-faint">/</span>
      <span className="first-letter:uppercase">{fecha === hoy ? `Hoy, ${fechaTexto}` : fechaTexto}</span>
    </span>
  );

  if (!empresa) {
    return (
      <div className="w-full">
        <PageHeader title="Registrar datos" subtitle={migas} />
        <ElegirNegocio
          empresas={empresas.map((e) => ({ slug: e.slug, nombre: e.nombre, icono: e.icono, color: e.color, estado: null }))}
        />
      </div>
    );
  }

  // Todo el mes de la fecha elegida (totales del mes y días con registros)
  const inicioMes = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const finMes = `${anio}-${String(mes).padStart(2, "0")}-${String(new Date(Date.UTC(anio, mes, 0)).getUTCDate()).padStart(2, "0")}`;
  // Se carga también la semana completa (lunes a domingo) de la fecha elegida: los indicadores
  // semanales (LlamaFood) buscan su registro en toda la semana aunque cruce de mes
  const sem = semanaDe(fecha);
  // Periodos elegidos (LlamaFood, hasta 3 meses): un registro que empezó antes puede cubrir la fecha elegida
  const atras = new Date(Date.UTC(anio, mes - 1, dia) - 92 * 864e5).toISOString().slice(0, 10);
  const desde = [inicioMes, sem.lunes, atras].sort()[0];
  const hasta = sem.domingo > finMes ? sem.domingo : finMes;
  const [{ data }, revisiones] = await Promise.all([
    db()
      .from("movimientos")
      .select("id, empresa_id, area_id, indicador_id, fecha, fecha_hasta, tipo, valores, lineas, detalle, evidencia, creado_por, creado_en")
      .eq("empresa_id", empresa.id)
      .eq("area_id", area.id)
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(3000),
    estadosRevision(area.id, [empresa.id], desde, hasta),
  ]);
  const movimientos = (data ?? []) as Movimiento[];
  // Plan anual y vencimientos: hace falta todo su historial, no solo el mes
  const conHistorial = inds.filter(usaHistorial).map((i) => i.id);
  if (conHistorial.length) {
    const { data: antes } = await db()
      .from("movimientos")
      .select("id, empresa_id, area_id, indicador_id, fecha, fecha_hasta, tipo, valores, lineas, detalle, evidencia, creado_por, creado_en")
      .eq("empresa_id", empresa.id)
      .in("indicador_id", conHistorial)
      .order("fecha", { ascending: false })
      .limit(2000);
    const vistos = new Set(movimientos.map((m) => m.id));
    movimientos.push(...((antes ?? []) as Movimiento[]).filter((m) => !vistos.has(m.id)));
  }
  const marcados = [...new Set(movimientos.filter((m) => m.tipo === "registro").map((m) => m.fecha))];

  const registro = (
    <RegistroDiario
      key={`${empresa.id}-${fecha}`}
      empresaId={empresa.id}
      areaId={area.id}
      indicadores={inds.filter((i) => i.captura).map((i) => paraEmpresa(i, empresa.id))}
      movimientos={movimientos.map((m) => ({ ...m, revision: revisiones?.get(m.id) ?? null }))}
      conRevision={revisiones !== null}
      fecha={fecha}
      mesLabel={MESES[mes - 1]}
      unaColumna={area.slug === "sistemas"}
    />
  );

  return (
    <div className="w-full">
      <header className="mb-7">
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Registrar datos</h1>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3 text-[14px] text-ink-2">
          {migas}
          <SelectorFecha key={fecha} fecha={fecha} hoy={hoy} marcados={marcados} />
        </div>
      </header>
      {area.slug === "sistemas" ? (
        <SeguimientoProyectos editable feedback={{ error: param(sp, "proyectos_error"), guardado: param(sp, "proyectos_guardado"), proyecto: param(sp, "proyecto") }}>
          {registro}
        </SeguimientoProyectos>
      ) : (
        registro
      )}
    </div>
  );
}
