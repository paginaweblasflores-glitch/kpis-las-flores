import { ExternalLink } from "lucide-react";
import { EVIDENCIAS_BUCKET, EVIDENCIAS_PREFIX, nombreEvidencia } from "@/lib/evidencia";
import { db } from "@/lib/supabase";
import { cx } from "./ui";

/** Se mantiene la lectura de enlaces antiguos para no romper registros históricos. */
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

export async function EvidenciaEnlaces({ texto, compacto, className }: { texto: string | null | undefined; compacto?: boolean; className?: string }) {
  const items = partirEvidencia(texto);
  if (!items.length) return <span className="text-muted">—</span>;
  const enlaces = await Promise.all(items.map(async (item) => {
    if (!item.startsWith(EVIDENCIAS_PREFIX)) return { item, href: item };
    const { data, error } = await db().storage.from(EVIDENCIAS_BUCKET).createSignedUrl(item, 3600);
    if (error) throw error;
    return { item, href: data.signedUrl };
  }));
  return (
    <ul className={cx("space-y-0.5", className)}>
      {enlaces.map(({ item, href }, i) => (
        <li key={i}>
          {/^https?:\/\//i.test(href) ? (
            <a href={href} target="_blank" rel="noreferrer" title={item} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
              {item.startsWith(EVIDENCIAS_PREFIX)
                ? compacto ? "PDF" : etiqueta(nombreEvidencia(item), 60)
                : compacto ? `Enlace ${items.length > 1 ? i + 1 : ""}`.trim() : etiqueta(item, 60)}
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          ) : (
            <span className="font-semibold text-ink">{item}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
