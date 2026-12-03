import { EVIDENCIAS_BUCKET, EVIDENCIAS_PREFIX, esExcelEvidencia, esImagenEvidencia, nombreEvidencia } from "@/lib/evidencia";
import { db } from "@/lib/supabase";
import { ListaEvidencias } from "./evidencia-lista";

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

/** Firma de una sola vez todos los archivos de muchos registros (evita una consulta por archivo). */
export async function firmarEvidencias(textos: (string | null | undefined)[]) {
  const rutas = [...new Set(textos.flatMap(partirEvidencia).filter((x) => x.startsWith(EVIDENCIAS_PREFIX)))];
  const mapa = new Map<string, string>();
  for (let i = 0; i < rutas.length; i += 200) {
    const { data } = await db().storage.from(EVIDENCIAS_BUCKET).createSignedUrls(rutas.slice(i, i + 200), 3600);
    for (const d of data ?? []) if (d.path && d.signedUrl && !d.error) mapa.set(d.path, d.signedUrl);
  }
  return mapa;
}

export async function EvidenciaEnlaces({
  texto,
  compacto,
  className,
  firmadas,
}: {
  texto: string | null | undefined;
  compacto?: boolean;
  className?: string;
  /** Enlaces ya firmados con firmarEvidencias() */
  firmadas?: Map<string, string>;
}) {
  const items = partirEvidencia(texto);
  if (!items.length) return <span className="text-muted">—</span>;
  const enlaces = await Promise.all(items.map(async (item) => {
    if (!item.startsWith(EVIDENCIAS_PREFIX)) return { item, href: item };
    if (firmadas) return { item, href: firmadas.get(item) ?? null };
    // Enlace temporal (1 h) al archivo privado (PDF o imagen); si falla, se muestra el nombre sin enlace en lugar de romper la página
    const { data, error } = await db().storage.from(EVIDENCIAS_BUCKET).createSignedUrl(item, 3600);
    return { item, href: error || !data ? null : data.signedUrl };
  }));
  return (
    <ListaEvidencias
      className={className}
      enlaces={enlaces.map(({ item, href }, i) => {
        const archivo = item.startsWith(EVIDENCIAS_PREFIX);
        return {
          href: href && /^https?:\/\//i.test(href) ? href : null,
          imagen: archivo && esImagenEvidencia(item),
          titulo: archivo ? nombreEvidencia(item) : item,
          texto: !(href && /^https?:\/\//i.test(href))
            ? archivo
              ? `${nombreEvidencia(item)} (no disponible)`
              : item
            : archivo
              ? compacto
                ? esImagenEvidencia(item) ? "Imagen" : esExcelEvidencia(item) ? "Excel" : "PDF"
                : etiqueta(nombreEvidencia(item), 60)
              : compacto
                ? `Enlace ${items.length > 1 ? i + 1 : ""}`.trim()
                : etiqueta(item, 60),
        };
      })}
    />
  );
}
