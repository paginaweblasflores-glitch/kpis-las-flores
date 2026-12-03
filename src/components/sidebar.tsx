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
  ChevronsUpDown,
  ClipboardPen,
  FileSpreadsheet,
  GitCompareArrows,
  Landmark,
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
import { AREAS_CON_CRONOGRAMA } from "@/lib/cronograma";
import { iniciales } from "@/lib/format";
import type { Area, Empresa } from "@/lib/types";

export interface SidebarProps {
  usuario: { nombre: string; rolLabel: string };
  empresas: Empresa[];
  empresaSel: string;
  areas: Area[];
  permisos: { registrar: boolean; comparativo: boolean; validacion: boolean; gerencia?: boolean };
  pendientesValidacion?: number;
  avisos?: number;
}

export function Sidebar(props: SidebarProps) {
  // El menú móvil queda abierto solo en la ruta donde se abrió (se cierra al navegar)
  const pathname = usePathname();
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === pathname;
  const conCronograma = props.areas.filter((a) => AREAS_CON_CRONOGRAMA.includes(a.slug));
  const setAbierto = (v: boolean) => setAbiertoEn(v ? pathname : null);
  const gerencia = Boolean(props.permisos.gerencia);

  return (
    <>
      {/* Barra superior móvil */}
      <div className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b-2 border-gold bg-side px-4 lg:hidden">
        <Marca />
        <button onClick={() => setAbierto(true)} aria-label="Abrir menú" className="grid h-10 w-10 place-items-center rounded-lg text-side-ink hover:bg-white/10">
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {abierto && <div className="fixed inset-0 z-40 bg-side/60 lg:hidden" onClick={() => setAbierto(false)} />}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-[232px] flex-col border-t-[3px] border-gold bg-side text-side-ink transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          abierto ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 pb-4 pt-4">
          <Marca />
          <button onClick={() => setAbierto(false)} aria-label="Cerrar menú" className="grid h-9 w-9 place-items-center rounded-lg text-side-muted hover:bg-white/10 lg:hidden">
            <X className="h-4 w-4" />
          </button>
        </div>

        <SelectorNegocio key={props.empresaSel} empresas={props.empresas} sel={props.empresaSel} />
        <Suspense fallback={null}>
          <SincronizarNegocio sel={props.empresaSel} />
        </Suspense>

        <nav className="scroll-fino mt-4 flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-4" aria-label="Principal">
          {/* Gerencia entra directo a los indicadores: sin panel, comparativo, validación ni reportes */}
          {!gerencia && <Item href="/" icon={LayoutDashboard} label="Panel principal" exacto />}
          {props.permisos.registrar && <Item href="/registrar" icon={ClipboardPen} label="Registrar datos" />}
          <Grupo icon={BarChart3} label="Indicadores" base="/areas" areas={props.areas} abiertoInicial={gerencia} />
          {conCronograma.length > 0 && <Grupo icon={CalendarRange} label="Cronograma" base="/cronograma" areas={conCronograma} abiertoInicial={gerencia} />}
          {props.permisos.comparativo && !gerencia && <Item href="/comparativo" icon={GitCompareArrows} label="Comparativo" />}
          {props.permisos.validacion && !gerencia && <Item href="/validacion" icon={ShieldCheck} label="Validación" badge={props.pendientesValidacion} />}
          {!gerencia && <Item href="/reportes" icon={FileSpreadsheet} label="Reportes" />}
          <Item href="/configuracion" icon={Settings} label="Configuración" />
        </nav>

        <div className="border-t border-white/10 px-2.5 pb-3 pt-2.5">
          <AvisosCampana claseItem={`${itemBase} ${itemOff}`} />
          <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-side-2 px-2.5 py-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-side-3 text-[13px] font-bold text-white ring-1 ring-white/20">
              {iniciales(props.usuario.nombre)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-white">{props.usuario.nombre}</p>
              <p className="truncate text-[12px] text-side-muted">{props.usuario.rolLabel}</p>
            </div>
            <form action={cerrarSesion}>
              <button title="Cerrar sesión" aria-label="Cerrar sesión" className="grid h-9 w-9 place-items-center rounded-lg text-side-muted hover:bg-white/10 hover:text-white">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}

function Marca() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <Image src="/logos/corporacion-circle.png" alt="" width={36} height={36} className="h-9 w-9 rounded-full ring-2 ring-gold/70" />
      <div className="leading-tight">
        <p className="text-[15px] font-bold text-white">KPIs Las Flores</p>
        <p className="text-[12px] text-side-muted">Corporación Las Flores</p>
      </div>
    </Link>
  );
}

function LogoEmpresa({ empresa, size = 28 }: { empresa: Empresa | null; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-lg bg-white" style={{ width: size, height: size }}>
      {empresa?.icono ? (
        <Image src={empresa.icono} alt="" width={size} height={size} className="h-[78%] w-[78%] object-contain" />
      ) : (
        <Landmark className="h-[60%] w-[60%] text-side" />
      )}
    </span>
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
function SincronizarNegocio({ sel }: { sel: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const ruta = `${pathname}?${sp.toString()}`;
  useEffect(() => {
    if (negocioGuardado() !== sel) router.refresh();
  }, [ruta, sel, router]);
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
  // Terminó de recargar con el nuevo negocio: se completa la barra de carga
  useEffect(() => {
    if (!pendiente) terminarCarga();
  }, [pendiente]);

  useEffect(() => {
    const cerrar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  const elegir = (slug: string) => {
    setAbierto(false);
    if (slug === seleccionLocal) return;
    setSeleccionLocal(slug);
    // Se guarda al instante en el navegador: si el usuario abre otra página antes de que
    // responda el servidor, esa página ya llega con el negocio elegido (sin pedirlo otra vez)
    recordarEmpresa(slug);
    iniciarCarga();
    start(async () => {
      await cambiarEmpresa(slug);
      router.refresh();
    });
  };

  return (
    <div ref={ref} className="relative mx-2.5">
      <p className="mb-1.5 px-1 text-[12px] font-medium text-side-muted">Negocio activo</p>
      <button
        onClick={() => setAbierto((v) => !v)}
        className={`flex w-full items-center gap-2.5 rounded-xl border border-white/12 bg-side-2 px-2.5 py-2 text-left transition hover:border-gold/60 hover:bg-side-3 ${
          pendiente ? "opacity-60" : ""
        } ${abierto ? "border-gold/70 bg-side-3" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={abierto}
      >
        <LogoEmpresa empresa={actual} size={30} />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold leading-tight text-white">{actual?.nombre ?? "Elige un negocio"}</span>
          {pendiente && <span className="block text-[12px] text-side-muted">Cambiando…</span>}
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-side-muted" />
      </button>
      {abierto && (
        <ul role="listbox" className="absolute left-0 right-0 top-[calc(100%+6px)] z-10 overflow-hidden rounded-xl border border-line bg-white p-1.5 text-ink shadow-pop">
          {empresas.map((o) => {
            const activa = o.slug === sel;
            return (
              <li key={o.slug} role="option" aria-selected={activa}>
                <button
                  onClick={() => elegir(o.slug)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-brand-50 ${activa ? "bg-gold-50" : ""}`}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-white">
                    {o.icono ? (
                      <Image src={o.icono} alt="" width={24} height={24} className="h-6 w-6 object-contain" />
                    ) : (
                      <Landmark className="h-4 w-4 text-brand" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold">{o.nombre}</span>
                    <span className="block text-[12px] text-muted">Solo este negocio</span>
                  </span>
                  {activa && <Check className="h-4 w-4 text-gold" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const itemBase = "relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[14px] transition-colors";
const itemOn = "bg-side-3 font-semibold text-white";
const itemOff = "text-side-muted hover:bg-white/[0.06] hover:text-white";

function Marcador() {
  return <span className="absolute -left-2.5 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-gold" />;
}

function Item({
  href,
  icon: Icon,
  label,
  badge,
  exacto,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  badge?: number;
  exacto?: boolean;
}) {
  const pathname = usePathname();
  const activo = exacto ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  return (
    <Link href={href} aria-current={activo ? "page" : undefined} className={`${itemBase} ${activo ? itemOn : itemOff}`}>
      {activo && <Marcador />}
      <Icon className={`h-[18px] w-[18px] ${activo ? "text-gold" : ""}`} />
      <span className="flex-1">{label}</span>
      {!!badge && badge > 0 && (
        <span className="min-w-[22px] rounded-full bg-white/15 px-1.5 py-0.5 text-center text-[11.5px] font-bold tabular text-white">{badge > 99 ? "99+" : badge}</span>
      )}
    </Link>
  );
}

function Grupo({ icon: Icon, label, base, areas, abiertoInicial = false }: { icon: React.ComponentType<{ className?: string }>; label: string; base: string; areas: Area[]; abiertoInicial?: boolean }) {
  const pathname = usePathname();
  const dentro = pathname.startsWith(base);
  const [manual, setManual] = useState<boolean | null>(null);
  const [navegando, setNavegando] = useState<string | null>(null);
  const abierto = manual ?? (dentro || abiertoInicial);

  if (areas.length === 1) {
    return <Item href={`${base}/${areas[0].slug}`} icon={Icon} label={`${label} · ${areas[0].nombre}`} />;
  }

  return (
    <div>
      <button onClick={() => setManual(!abierto)} aria-expanded={abierto} className={`${itemBase} w-full ${dentro ? "text-white" : itemOff}`}>
        <Icon className={`h-[18px] w-[18px] ${dentro ? "text-gold" : ""}`} />
        <span className="flex-1 text-left">{label}</span>
        <ChevronDown className={`h-4 w-4 text-side-muted transition ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <div className="ml-[21px] mt-1 space-y-0.5 border-l border-white/12 pl-3">
          {areas.map((a) => {
            const href = `${base}/${a.slug}`;
            const activo = pathname === href;
            return (
              <Link
                key={a.id}
                href={href}
                onClick={() => setNavegando(href)}
                aria-current={activo ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] transition-colors ${activo ? itemOn : itemOff}`}
              >
                <AreaIcon icono={a.icono} className={`h-4 w-4 ${activo ? "text-gold" : "opacity-80"}`} />
                <span className="flex-1">{a.nombre}</span>
                {navegando === href && pathname !== href && <span className="h-2 w-2 animate-pulse rounded-full bg-gold" />}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
