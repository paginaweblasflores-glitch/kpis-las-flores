"use client";

import { negocioValido, recordarEmpresa } from "@/lib/empresa-cliente";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useTransition } from "react";
import {
  BarChart3,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  ClipboardPen,
  FileSpreadsheet,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { cambiarEmpresa } from "@/app/(app)/actions";
import { cerrarSesion } from "@/app/login/actions";
import { AreaIcon } from "./iconos";
import { AvisosCampana } from "./avisos-campana";
import { iniciarCarga, terminarCarga } from "./barra-carga";
import { rutaSeccion, seccionesDeArea, type Seccion } from "@/lib/modulos";
import { cn } from "@/lib/gc";
import type { Area, Empresa } from "@/lib/types";

export interface ShellProps {
  usuario: { nombre: string; rolLabel: string };
  empresas: Empresa[];
  empresaSel: string;
  /** Áreas cuyos indicadores puede ver */
  areas: Area[];
  /** Áreas con módulo de trabajo que puede ver (Inocuidad…) */
  modulos: Area[];
  /** Áreas con cronograma anual (Gantt) */
  conCronograma: Area[];
  /** Usuario de una sola área con módulo: ve sus secciones directamente */
  areaUnica: Area | null;
  permisos: { registrar: boolean; comparativo: boolean; validacion: boolean; gerencia: boolean; panel: boolean; reportes: boolean };
  hoy: string;
  children: React.ReactNode;
}

/** Marco de la aplicación (como Gestión Corporativa): barra lateral grafito + barra superior con la ruta + contenido. */
export function Shell(props: ShellProps) {
  // El menú del celular queda abierto solo en la ruta donde se abrió (se cierra al navegar)
  const pathname = usePathname();
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === pathname;
  const cerrar = () => setAbiertoEn(null);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      {abierto && <div className="no-print fixed inset-0 z-40 bg-void/50 backdrop-blur-[2px] lg:hidden" onClick={cerrar} />}
      <Sidebar {...props} pathname={pathname} abierto={abierto} cerrar={cerrar} />
      <Suspense fallback={null}>
        <SincronizarNegocio sel={props.empresaSel} empresas={props.empresas} />
      </Suspense>
      <div className="flex min-w-0 flex-col">
        <Topbar {...props} pathname={pathname} abrir={() => setAbiertoEn(pathname)} />
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8">{props.children}</main>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------- Barra lateral
function Sidebar(p: ShellProps & { pathname: string; abierto: boolean; cerrar: () => void }) {
  const { pathname, permisos } = p;
  // Quien lleva un solo negocio ve su logo y su nombre; no tiene qué elegir
  const unico = p.empresas.length === 1 ? p.empresas[0] : null;
  return (
    <aside
      className={cn(
        "zona-oscura no-print fixed inset-y-0 left-0 z-50 flex w-[240px] flex-col bg-side transition-transform duration-200 ease-out",
        "lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0",
        p.abierto ? "translate-x-0" : "-translate-x-full",
      )}
    >
      <div className="mb-3 flex h-16 items-center justify-between border-b border-line px-4">
        <Link href="/" className="flex items-center gap-2.5 rounded-md focus-visible:outline-offset-4">
          <span className="grid size-9 place-items-center rounded-full bg-white">
            <Image src={unico?.icono ?? "/logos/corporacion-circle.png"} alt="" width={unico ? 21 : 28} height={unico ? 21 : 28} />
          </span>
          <span className="leading-tight">
            <span className="block text-[16px] font-bold tracking-tight">{unico?.nombre ?? "Las Flores"}</span>
            <span className="block text-[12px] text-subtle">Gestión corporativa</span>
          </span>
        </Link>
        <button onClick={p.cerrar} className="grid size-8 place-items-center rounded-md text-muted hover:bg-card hover:text-ink lg:hidden" aria-label="Cerrar menú">
          <X className="size-4" />
        </button>
      </div>

      {!unico && (
        <div className="px-3 pb-3">
          <SelectorNegocio key={p.empresaSel} empresas={p.empresas} sel={p.empresaSel} />
        </div>
      )}

      <nav
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) p.cerrar();
        }}
        className="flex-1 scroll-fino overflow-y-auto px-3 pb-4"
        aria-label="Navegación principal"
      >
        {/* El Panel principal va siempre primero */}
        {p.areaUnica && permisos.panel && (
          <div className="mb-0.5">
            <ItemNav href="/" activo={pathname === "/"} icono={LayoutDashboard}>
              Panel principal
            </ItemNav>
          </div>
        )}
        {p.areaUnica && <AreaUnica area={p.areaUnica} pathname={pathname} />}

        {!p.areaUnica && <p className="mt-1 mb-1.5 px-3 text-[12px] font-semibold text-subtle">Panel de gerencia</p>}
        <div className="space-y-0.5">
          {permisos.panel && !p.areaUnica && (
            <ItemNav href="/" activo={pathname === "/"} icono={LayoutDashboard}>
              Panel principal
            </ItemNav>
          )}
          {permisos.registrar && (
            <ItemNav href="/registrar" activo={pathname.startsWith("/registrar")} icono={ClipboardPen}>
              Registrar datos
            </ItemNav>
          )}
          {!p.areaUnica && <GrupoLista icono={BarChart3} label="Indicadores" base="/areas" areas={p.areas} pathname={pathname} abiertoInicial={permisos.gerencia} exacto />}
          {p.conCronograma.length > 0 && <GrupoLista icono={CalendarRange} label="Cronograma anual" base="/cronograma" areas={p.conCronograma} pathname={pathname} />}
          {permisos.comparativo && (
            <ItemNav href="/comparativo" activo={pathname.startsWith("/comparativo")} icono={GitCompareArrows}>
              Comparativo
            </ItemNav>
          )}
          {permisos.validacion && (
            <ItemNav href="/validacion" activo={pathname.startsWith("/validacion")} icono={ShieldCheck}>
              Validación
            </ItemNav>
          )}
          {permisos.reportes && !p.areaUnica && (
            <ItemNav href="/reportes" activo={pathname.startsWith("/reportes")} icono={FileSpreadsheet}>
              Reportes
            </ItemNav>
          )}
        </div>

        {!p.areaUnica && p.modulos.length > 0 && (
          <>
            <p className="mt-4 mb-1.5 border-t border-line px-3 pt-4 text-[12px] font-semibold text-subtle">Áreas</p>
            <div className="space-y-0.5">
              {p.modulos.map((a) => (
                <div key={a.id} className="space-y-0.5">
                  <GrupoArea area={a} pathname={pathname} />
                  <SeccionesAparte area={a} pathname={pathname} />
                </div>
              ))}
            </div>
          </>
        )}

        <div className={cn("space-y-0.5", p.areaUnica ? "mt-0.5" : "mt-4 border-t border-line pt-4")}>
          {/* Para un área, Reportes queda aquí, después de su trabajo diario */}
          {permisos.reportes && p.areaUnica && (
            <ItemNav href="/reportes" activo={pathname.startsWith("/reportes")} icono={FileSpreadsheet}>
              Reportes
            </ItemNav>
          )}
          <ItemNav href="/configuracion" activo={pathname.startsWith("/configuracion")} icono={Settings}>
            Configuración
          </ItemNav>
        </div>
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-1">
          <Link
            href="/configuracion"
            onClick={p.cerrar}
            title="Configuración"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1.5 py-1.5 transition-colors hover:bg-card"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-500 text-[12px] font-bold text-white" aria-hidden>
              {p.usuario.nombre.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[13px] font-semibold">{p.usuario.nombre}</p>
              <p className="truncate text-[12px] text-subtle">{p.usuario.rolLabel}</p>
            </div>
          </Link>
          <form action={cerrarSesion}>
            <button className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-card hover:text-ink" aria-label="Cerrar sesión" title="Cerrar sesión">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}

function ItemNav({ href, activo, icono: Icono, children, sub }: { href: string; activo: boolean; icono: React.ComponentType<{ className?: string }>; children: React.ReactNode; sub?: boolean }) {
  return (
    <Link
      href={href}
      prefetch // la página completa se prepara antes del clic
      aria-current={activo ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-3 text-[14px] transition-colors duration-150",
        sub ? "min-h-9 py-1.5" : "min-h-10 py-2",
        activo ? "bg-[#1f5768] font-semibold text-white" : "font-medium text-muted hover:bg-card hover:text-ink",
      )}
    >
      <Icono className={cn("size-[18px] shrink-0", activo ? "text-white" : "text-subtle group-hover:text-ink")} />
      <span className="leading-snug">{children}</span>
    </Link>
  );
}

function activoEn(pathname: string, base: string, slug: string) {
  return slug ? pathname.startsWith(`${base}/${slug}`) : pathname === base;
}

/** Usuario de una sola área con módulo: sus indicadores y, en un desplegable, sus tareas. */
function AreaUnica({ area, pathname }: { area: Area; pathname: string }) {
  const base = `/areas/${area.slug}`;
  const todas = seccionesDeArea(area.slug);
  return (
    <div className="space-y-0.5">
      {todas
        .filter((s) => !s.slug)
        .map((s) => (
          <ItemNav key={s.slug} href={base} activo={pathname === base} icono={s.icono}>
            {s.nombre}
          </ItemNav>
        ))}
      <GrupoArea area={area} secciones={todas.filter((s) => s.slug && !s.aparte)} pathname={pathname} />
      <SeccionesAparte area={area} pathname={pathname} />
    </div>
  );
}

/** Módulos del área que no son tareas (el Cronograma mensual): van debajo del desplegable, no dentro. */
function SeccionesAparte({ area, pathname }: { area: Area; pathname: string }) {
  return seccionesDeArea(area.slug)
    .filter((s) => s.aparte)
    .map((s) => (
      <ItemNav key={s.slug} href={rutaSeccion(area.slug, s)} activo={activoEn(pathname, `/areas/${area.slug}`, s.slug)} icono={s.icono}>
        {s.nombre}
      </ItemNav>
    ));
}

/** Área con módulo: se despliega con sus secciones, colgadas de una línea vertical. */
function GrupoArea({ area, secciones = seccionesDeArea(area.slug).filter((s) => !s.aparte), pathname }: { area: Area; secciones?: Seccion[]; pathname: string }) {
  const base = `/areas/${area.slug}`;
  const activa = (s: Seccion) => (s.href ? pathname.startsWith(s.href) : activoEn(pathname, base, s.slug));
  const dentro = secciones.some(activa);
  // Abierto si estás en una de sus tareas; cerrado en el resto del sistema. El clic manda
  // mientras sigas en la misma página: al cambiar de página vuelve a aplicarse la regla.
  const [manual, setManual] = useState<{ en: string; abierto: boolean } | null>(null);
  const abierto = manual?.en === pathname ? manual.abierto : dentro;
  return (
    <div>
      <button
        onClick={() => setManual({ en: pathname, abierto: !abierto })}
        aria-expanded={abierto}
        className={cn("group flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[14px] transition-colors duration-150", dentro ? "font-semibold text-ink" : "font-medium text-muted hover:bg-card hover:text-ink")}
      >
        <AreaIcon icono={area.icono} className={cn("size-[18px] shrink-0", dentro ? "text-brand-texto" : "text-subtle")} />
        <span className="flex-1 truncate text-left">{area.nombre}</span>
        <ChevronDown className={cn("size-3.5 text-subtle transition-transform duration-150", abierto && "rotate-180")} />
      </button>
      {abierto && (
        <ul className="mt-0.5 mb-1.5 ml-[19px] border-l border-line-strong">
          {secciones.map((s) => {
            const on = activa(s);
            return (
              <li key={s.slug}>
                <Link
                  href={rutaSeccion(area.slug, s)}
                  prefetch
                  aria-current={on ? "page" : undefined}
                  className={cn("-ml-px flex min-h-9 items-center border-l-2 py-1 pl-[18px] text-[14px] transition-colors duration-150", on ? "border-brand-texto font-medium text-ink" : "border-transparent text-muted hover:text-ink")}
                >
                  {s.nombre}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Lista de áreas bajo un mismo enlace (Indicadores, Cronograma anual). */
function GrupoLista({
  icono: Icono,
  label,
  base,
  areas,
  pathname,
  abiertoInicial = false,
  exacto = false,
}: {
  icono: React.ComponentType<{ className?: string }>;
  label: string;
  base: string;
  areas: Area[];
  pathname: string;
  abiertoInicial?: boolean;
  /** Indicadores: /areas/inocuidad/inspeccion es del módulo, no de los indicadores */
  exacto?: boolean;
}) {
  const esActivo = (href: string) => (exacto ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const dentro = areas.some((a) => esActivo(`${base}/${a.slug}`));
  const [manual, setManual] = useState<boolean | null>(null);
  const abierto = manual ?? (dentro || abiertoInicial);

  if (areas.length === 1) {
    const href = `${base}/${areas[0].slug}`;
    return (
      <ItemNav href={href} activo={esActivo(href)} icono={Icono}>
        {label} · {areas[0].nombre}
      </ItemNav>
    );
  }
  return (
    <div>
      <button
        onClick={() => setManual(!abierto)}
        aria-expanded={abierto}
        className={cn("group flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[14px] transition-colors duration-150", dentro ? "text-ink" : "text-muted hover:bg-card hover:text-ink")}
      >
        <Icono className={cn("size-[18px] shrink-0", dentro ? "text-brand-texto" : "text-subtle")} />
        <span className="flex-1 truncate text-left">{label}</span>
        <ChevronRight className={cn("size-3.5 text-subtle transition-transform duration-150", abierto && "rotate-90")} />
      </button>
      {abierto && (
        <div className="relative mt-0.5 mb-1.5 ml-[19px] space-y-0.5 pl-2.5 before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-line">
          {areas.map((a) => {
            const href = `${base}/${a.slug}`;
            return (
              <Link
                key={a.id}
                href={href}
                prefetch
                aria-current={esActivo(href) ? "page" : undefined}
                className={cn(
                  "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[14px] transition-colors duration-150",
                  esActivo(href) ? "bg-[#1f5768] font-semibold text-white" : "text-muted hover:bg-card hover:text-ink",
                )}
              >
                <AreaIcon icono={a.icono} className={cn("size-[18px] shrink-0", esActivo(href) ? "text-white" : "text-subtle group-hover:text-ink")} />
                <span className="truncate">{a.nombre}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Lee el negocio activo guardado en el navegador (cookie kpi_empresa). */
function negocioGuardado() {
  const m = document.cookie.match(/(?:^|;\s*)kpi_empresa=([^;]*)/);
  return negocioValido(m ? decodeURIComponent(m[1]) : undefined);
}

/**
 * Un enlace que cambia de negocio (p. ej. «Registrar» de Hotel Umaru en el Panel, o un aviso)
 * cambia la página pero no vuelve a pedir el menú. Al cambiar de ruta se compara el negocio
 * guardado con el que muestra el menú y, si no coinciden, se recarga para que siempre digan lo mismo.
 */
function SincronizarNegocio({ sel, empresas }: { sel: string; empresas: Empresa[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const ruta = `${pathname}?${sp.toString()}`;
  useEffect(() => {
    const guardado = negocioGuardado();
    if (guardado === sel) return;
    // Quedó guardado un negocio que no es del usuario (p. ej. de otra cuenta en este equipo): se corrige
    if (!empresas.some((e) => e.slug === guardado)) recordarEmpresa(sel);
    else router.refresh();
  }, [ruta, sel, router, empresas]);
  return null;
}

/** Único control de contexto: el negocio activo filtra todo el sistema. */
function SelectorNegocio({ empresas, sel }: { empresas: Empresa[]; sel: string }) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, start] = useTransition();
  const [seleccionLocal, setSeleccionLocal] = useState(sel);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const actual = empresas.find((e) => e.slug === seleccionLocal) ?? null;
  useEffect(() => {
    if (!pendiente) terminarCarga();
  }, [pendiente]);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  const elegir = (slug: string) => {
    setAbierto(false);
    if (slug === seleccionLocal) return;
    setSeleccionLocal(slug);
    // Se guarda al instante en el navegador: la página que se abra después ya llega con el negocio elegido
    recordarEmpresa(slug);
    iniciarCarga();
    start(async () => {
      await cambiarEmpresa(slug);
      router.refresh();
    });
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setAbierto((a) => !a)}
        disabled={pendiente}
        aria-expanded={abierto}
        aria-haspopup="listbox"
        className="flex w-full items-center gap-2.5 rounded-md border border-line bg-card px-2.5 py-2 text-left transition-colors hover:border-line-strong disabled:opacity-60"
      >
        <span className="size-2.5 shrink-0 rounded-full ring-2 ring-white/10" style={{ background: actual?.color ?? "#8f8781" }} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[12px] text-subtle">{pendiente ? "Cambiando…" : "Negocio"}</span>
          <span className="block truncate text-[13px] font-medium">{actual?.nombre ?? "Elige un negocio"}</span>
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-subtle" />
      </button>
      {abierto && (
        <ul role="listbox" className="absolute inset-x-0 z-20 mt-1.5 rounded-md border border-line-strong bg-card p-1 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.6)]">
          {empresas.map((o) => {
            const activa = o.slug === seleccionLocal;
            return (
              <li key={o.slug} role="option" aria-selected={activa}>
                <button onClick={() => elegir(o.slug)} className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-card-2">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: o.color }} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px]">{o.nombre}</span>
                    <span className="block truncate text-[12px] text-subtle">{o.razon_social ?? "Solo este negocio"}</span>
                  </span>
                  {activa && <Check className="size-3.5 text-brand-texto" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------- Barra superior
const PAGINAS: [string, string][] = [
  ["/registrar", "Registrar datos"],
  ["/comparativo", "Comparativo"],
  ["/validacion", "Validación"],
  ["/reportes", "Reportes"],
  ["/configuracion", "Configuración"],
];

function Topbar(p: ShellProps & { pathname: string; abrir: () => void }) {
  const { pathname } = p;
  const local = p.empresas.find((e) => e.slug === p.empresaSel);
  const [seg1, seg2, seg3] = pathname.split("/").filter(Boolean);
  const todas = [...p.areas, ...p.modulos];
  const area = (seg1 === "areas" || seg1 === "cronograma") && seg2 ? todas.find((a) => a.slug === seg2) : undefined;
  const seccion = area && seg1 === "areas" ? seccionesDeArea(area.slug).find((s) => s.slug === (seg3 ?? "")) : undefined;
  const titulo = seg1 === "cronograma" ? (area && seccionesDeArea(area.slug).find((x) => x.href === `/cronograma/${area.slug}`)?.nombre) ?? "Cronograma anual" : seccion?.nombre ?? (seg1 === "areas" ? "Indicadores" : PAGINAS.find(([r]) => pathname.startsWith(r))?.[1] ?? "Panel principal");

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-card px-4 sm:px-6 lg:px-8">
      <button onClick={p.abrir} className="-ml-1.5 grid size-9 place-items-center rounded-md text-muted hover:bg-card-2 hover:text-ink lg:hidden" aria-label="Abrir menú">
        <Menu className="size-5" />
      </button>

      <nav aria-label="Ruta" className="flex min-w-0 items-center gap-1.5 text-[14px]">
        {area ? (
          <>
            <Link href={`/areas/${area.slug}`} className="flex min-w-0 items-center gap-2 rounded-md px-1 py-0.5 text-muted hover:text-ink">
              <AreaIcon icono={area.icono} className="size-[18px] shrink-0 text-brand-texto" />
              <span className="truncate">{area.nombre}</span>
            </Link>
            <ChevronRight className="size-3.5 shrink-0 text-line-strong" />
            <span className="truncate font-medium text-ink" aria-current="page">
              {titulo}
            </span>
          </>
        ) : (
          <span className="truncate font-medium text-ink" aria-current="page">
            {titulo}
          </span>
        )}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <span className="hidden items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-[13px] text-muted sm:flex">
          <span className="size-2 rounded-full" style={{ background: local?.color ?? "#8f8781" }} />
          {local?.nombre ?? "Todos los negocios"}
        </span>
        <span className="hidden text-[13px] text-subtle md:block">{p.hoy}</span>
        <AvisosCampana enBarra />
      </div>
    </header>
  );
}
