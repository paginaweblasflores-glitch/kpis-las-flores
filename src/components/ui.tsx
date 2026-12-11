import Image from "next/image";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { EstadoRegistro, Empresa } from "@/lib/types";
import type { Semaforo } from "@/lib/kpi";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/* ---------------------------------------------------------------------
   Nichos (cards): superficie blanca sobre piedra, borde + sombra suave.
   --------------------------------------------------------------------- */
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cx("rounded-[6px] border border-line bg-card shadow-card", className)}>{children}</section>;
}

/** Medallón de icono (nicho del retablo). */
export function Medallon({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-card-2 text-subtle", className)}>
      {children}
    </div>
  );
}

export function CardHeader({
  icon,
  title,
  subtitle,
  right,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex min-h-[46px] flex-wrap items-center gap-3 border-b border-line bg-card-2/40 px-5 py-2.5", className)}>
      {icon && <Medallon>{icon}</Medallon>}
      <div className="min-w-0 flex-1">
        <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.01em] text-balance text-ink">{title}</h1>
          {subtitle && <div className="mt-1 text-[13.5px] text-muted">{subtitle}</div>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}

export function SectionTitle({ icon, children, right }: { icon?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 mt-10 flex items-center gap-2 first:mt-0">
      {icon && <span className="text-brand">{icon}</span>}
      <h2 className="flex-1 text-[15px] font-semibold text-ink">{children}</h2>
      {right}
    </div>
  );
}

/* ---------------------------------------------------------------------
   Estados
   --------------------------------------------------------------------- */
const ESTADO_ESTILO: Record<EstadoRegistro | "pendiente", { label: string; cls: string; dot: string }> = {
  pendiente: { label: "Sin enviar", cls: "bg-line-2 text-ink-2", dot: "bg-faint" },
  borrador: { label: "Borrador", cls: "bg-line-2 text-ink ring-1 ring-inset ring-line", dot: "bg-ink-2" },
  enviado: { label: "En revisión", cls: "bg-warn-50 text-warn", dot: "bg-warn" },
  observado: { label: "Observado", cls: "bg-bad-50 text-bad", dot: "bg-bad" },
  validado: { label: "Validado", cls: "bg-ok-50 text-ok", dot: "bg-ok" },
};

export function EstadoBadge({ estado, className }: { estado: EstadoRegistro | "pendiente" | null; className?: string }) {
  const e = ESTADO_ESTILO[estado ?? "pendiente"] ?? ESTADO_ESTILO.pendiente;
  return (
    <span className={cx("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[12px] font-medium leading-none", e.cls, className)}>
      <span className={cx("h-1.5 w-1.5 rounded-full", e.dot)} />
      {e.label}
    </span>
  );
}

export const estadoLabel = (e: EstadoRegistro | "pendiente" | null) => (ESTADO_ESTILO[e ?? "pendiente"] ?? ESTADO_ESTILO.pendiente).label;
export const estadoDot = (e: EstadoRegistro | "pendiente" | null) => (ESTADO_ESTILO[e ?? "pendiente"] ?? ESTADO_ESTILO.pendiente).dot;

const SEMAFORO: Record<Semaforo, { cls: string; label: string }> = {
  verde: { cls: "bg-ok", label: "En meta" },
  amarillo: { cls: "bg-warn", label: "Cerca de la meta" },
  rojo: { cls: "bg-bad", label: "Fuera de meta" },
};

export function SemaforoBadge({ s, punto }: { s: Semaforo | null; punto?: boolean }) {
  if (!s) return null;
  const v = SEMAFORO[s];
  return (
    <span title={v.label} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-2">
      <span className={cx("h-2.5 w-2.5 rounded-full ring-2 ring-white", v.cls)} />
      {!punto && v.label}
    </span>
  );
}

/** Indicador de tendencia: flecha + texto, verde si es favorable. */
export function Tendencia({
  texto,
  favorable,
  cambio,
  className,
}: {
  texto: string;
  favorable: boolean | null;
  cambio: number | null;
  className?: string;
}) {
  const Icon = cambio === null || cambio === 0 ? Minus : cambio > 0 ? ArrowUpRight : ArrowDownRight;
  const color = favorable === null ? "text-ink-2 bg-line-2" : favorable ? "text-ok bg-ok-50" : "text-bad bg-bad-50";
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[12px] font-semibold tabular", color, className)}>
      <Icon className="h-3.5 w-3.5" />
      {texto}
    </span>
  );
}

export function EmpresaChip({ empresa, className }: { empresa: Empresa; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 text-[13px] font-semibold text-ink", className)}>
      {empresa.icono ? (
        <Image src={empresa.icono} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
      ) : (
        <span className="h-2 w-2 rounded-full" style={{ background: empresa.color }} />
      )}
      {empresa.nombre}
    </span>
  );
}

export function Vacio({ titulo, texto, icon, children }: { titulo: string; texto?: string; icon?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <Medallon className="mb-3 h-12 w-12">{icon}</Medallon>}
      <p className="text-[15px] font-semibold text-ink">{titulo}</p>
      {texto && <p className="mt-1 max-w-md text-[13.5px] text-muted">{texto}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------------
   Botones: una jerarquía clara.
   primary   → la acción principal de la pantalla (añil sólido)
   secondary → acción alternativa (relleno añil suave)
   ghost     → acción terciaria (solo texto)
   ok        → aprobar / validar
   --------------------------------------------------------------------- */
const btnBase =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[background-color,border-color,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-60";
const VARIANTES = {
  primary: "bg-brand-500 text-white hover:bg-brand-600 active:bg-brand-700",
  secondary: "border border-line-strong bg-white text-ink hover:border-dusty hover:bg-card-2",
  ghost: "text-muted hover:bg-card-2 hover:text-ink",
  ok: "bg-ok text-white hover:brightness-95",
};
const mk = (tam: string) =>
  Object.fromEntries(Object.entries(VARIANTES).map(([k, v]) => [k, `${btnBase} ${tam} ${v}`])) as Record<keyof typeof VARIANTES, string>;

export const btn = mk("h-9 rounded-[5px] px-3.5 text-[13.5px]");
export const btnSm = mk("h-8 rounded-[5px] px-2.5 text-[12.5px]");

/* ---------------------------------------------------------------------
   Campos: se distinguen claramente de las tarjetas (borde marcado,
   ligera sombra interior, foco añil).
   --------------------------------------------------------------------- */
export const inputCls =
  "h-9 w-full rounded-[5px] border border-line-strong bg-white px-3 text-[13.5px] text-ink outline-none transition-colors placeholder:text-subtle hover:border-dusty focus:border-brand-500 focus:ring-[3px] focus:ring-brand-500/20 disabled:bg-card-2 disabled:text-muted";

export const labelCls = "mb-1.5 block text-[13px] font-medium text-ink";
export const inputSmCls = inputCls.replace("h-9", "h-8").replace("text-[13.5px]", "text-[13px]");
export const textareaCls = inputCls.replace("h-9", "min-h-[88px] py-2");
