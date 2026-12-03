"use client";

import { useState } from "react";
import { CheckCircle2, FileText, ImageIcon, Link2, Plus, Upload, X } from "lucide-react";
import { ACCEPT_CON_EXCEL, ACCEPT_EVIDENCIA, MAX_EVIDENCIAS, esArchivoEvidencia, esEvidenciaValida, esImagenEvidencia, nombreEvidencia } from "@/lib/evidencia";
import { btnSm, cx, inputCls, labelCls } from "@/components/ui";
import { descartarEvidencia, subirEvidencia } from "@/app/(app)/registrar/actions";
import { useVisorEvidencias } from "./visor-imagenes";

const LADO_MAX = 1600;
const PESO_SIN_REDUCIR = 350 * 1024;

/**
 * Reduce fotos y capturas antes de subirlas (máx. 1600 px, JPEG): una foto de
 * celular de 4 MB queda en ~250 KB. Así el almacenamiento aguanta años de boletas.
 */
async function reducirImagen(archivo: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type) || archivo.size <= PESO_SIN_REDUCIR) return archivo;
  try {
    const bmp = await createImageBitmap(archivo);
    const escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * escala);
    const h = Math.round(bmp.height * escala);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return archivo;
    ctx.fillStyle = "#fff"; // fondo blanco para PNG con transparencia
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.8));
    if (!blob || blob.size >= archivo.size) return archivo;
    return new File([blob], archivo.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return archivo;
  }
}

/** Lista de evidencias (archivos y enlaces) con «Subir archivo» y «Agregar enlace». */
export function EvidenciaEditor({
  id,
  areaId,
  valor,
  onChange,
  obligatoria,
  archivo,
  disabled,
  onSubiendo,
}: {
  id: string;
  areaId: number;
  valor: string[];
  onChange: (f: (l: string[]) => string[]) => void;
  obligatoria: boolean;
  /** Nombre del campo cuando pide un archivo (Excel, PDF o imagen) en vez de evidencia */
  archivo?: string;
  disabled?: boolean;
  onSubiendo?: (v: boolean) => void;
}) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const visor = useVisorEvidencias();

  const cargar = async (archivos: File[]) => {
    if (!archivos.length) return;
    setError(null);
    const libres = MAX_EVIDENCIAS - valor.length;
    if (archivos.length > libres) {
      setError(`Máximo ${MAX_EVIDENCIAS} ${archivo ? "archivos" : "evidencias"}.`);
      archivos = archivos.slice(0, Math.max(0, libres));
    }
    setSubiendo(true);
    onSubiendo?.(true);
    try {
      for (const original of archivos) {
        const reducido = await reducirImagen(original);
        const fd = new FormData();
        fd.set("areaId", String(areaId));
        fd.set("archivo", reducido);
        const r = await subirEvidencia(fd);
        if (!r.ok || !r.ruta) {
          setError(`${original.name}: ${r.error ?? "no se pudo cargar."}`);
          continue;
        }
        const ruta = r.ruta;
        onChange((l) => [...l, ruta]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar el archivo.");
    } finally {
      setSubiendo(false);
      onSubiendo?.(false);
    }
  };

  return (
    <div>
      <p className={labelCls}>
        {archivo ?? "Evidencia"} {obligatoria ? <span className="text-bad">*</span> : <span className="font-normal text-muted">(opcional)</span>}
      </p>
      {valor.length > 0 && (
        <ul className="mb-2 space-y-2">
          {valor.map((ev, k) => (
            <li key={k} className="flex items-center gap-2">
              {esArchivoEvidencia(ev) && esImagenEvidencia(ev) ? (
                <button
                  type="button"
                  onClick={() => void visor.abrir(valor, ev)}
                  title="Ver imagen"
                  className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-tint px-3 text-left text-[13.5px] hover:border-brand"
                >
                  <ImageIcon className="h-4 w-4 shrink-0 text-brand" />
                  <span className="truncate font-medium text-brand underline-offset-2 hover:underline">{nombreEvidencia(ev)}</span>
                  {visor.cargando ? <span className="ml-auto text-[12px] text-muted">Abriendo…</span> : <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-ok" />}
                </button>
              ) : esArchivoEvidencia(ev) ? (
                <span className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-tint px-3 text-[13.5px]">
                  <FileText className="h-4 w-4 shrink-0 text-bad" />
                  <span className="truncate font-medium text-ink">{nombreEvidencia(ev)}</span>
                  <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-ok" />
                </span>
              ) : (
                <span className="relative min-w-0 flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    value={ev}
                    onChange={(e) => onChange((l) => l.map((x, j) => (j === k ? e.target.value : x)))}
                    disabled={disabled}
                    placeholder="https://…"
                    aria-label={`Enlace de evidencia ${k + 1}`}
                    className={cx(inputCls, "h-10 pl-9 text-[14px]", ev.trim() && !esEvidenciaValida(ev.trim(), areaId) && "border-bad")}
                  />
                </span>
              )}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => {
                    onChange((l) => l.filter((_, j) => j !== k));
                    // La foto quitada se borra del almacenamiento (si ningún registro guardado la usa)
                    if (esArchivoEvidencia(ev)) void descartarEvidencia(ev).catch(() => undefined);
                  }}
                  aria-label={`Quitar evidencia ${k + 1}`}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted hover:bg-line-2 hover:text-bad"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {disabled && valor.length === 0 && <p className="text-[13.5px] text-muted">{archivo ? "Sin archivo" : "Sin evidencia"}</p>}
      {!disabled && valor.length < MAX_EVIDENCIAS && (
        <div className="flex flex-wrap gap-2">
          <label className={cx(btnSm.secondary, "cursor-pointer", subiendo && "pointer-events-none opacity-55")}>
            <Upload className="h-4 w-4" /> {subiendo ? "Subiendo…" : archivo ? "Subir Excel, PDF o imagen" : "Subir foto o PDF"}
            <input
              id={id}
              type="file"
              accept={archivo ? ACCEPT_CON_EXCEL : ACCEPT_EVIDENCIA}
              multiple
              className="sr-only"
              disabled={subiendo}
              onChange={(e) => {
                const archivos = Array.from(e.currentTarget.files ?? []);
                e.currentTarget.value = "";
                void cargar(archivos);
              }}
            />
          </label>
          {!archivo && (
            <button type="button" onClick={() => onChange((l) => [...l, ""])} className={btnSm.ghost}>
              <Plus className="h-4 w-4" /> Enlace
            </button>
          )}
        </div>
      )}
      {error && <p className="mt-1.5 text-[12.5px] text-bad">{error}</p>}
      {visor.visor}
    </div>
  );
}
