import { ExternalLink } from "lucide-react";
import { cx } from "./ui";

/** La evidencia puede tener varios enlaces o referencias, uno por línea. */
export function partirEvidencia(texto: string | null | undefined) {
  return (texto ?? "")
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function etiqueta(url: string, max: number) {
  const limpio = url.replace(/^https?:\/\/(www\.)?/, "");
  return limpio.length > max ? limpio.slice(0, max) + "…" : limpio;
}

export function EvidenciaEnlaces({ texto, compacto, className }: { texto: string | null | undefined; compacto?: boolean; className?: string }) {
  const items = partirEvidencia(texto);
  if (!items.length) return <span className="text-muted">—</span>;
  return (
    <ul className={cx("space-y-0.5", className)}>
      {items.map((x, i) => (
        <li key={i}>
          {/^https?:\/\//i.test(x) ? (
            <a href={x} target="_blank" rel="noreferrer" title={x} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
              {compacto ? `Enlace ${items.length > 1 ? i + 1 : ""}`.trim() : etiqueta(x, 60)} <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          ) : (
            <span className="font-semibold text-ink">{x}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
