"use client";

import { useState } from "react";
import { ClipboardPaste } from "lucide-react";
import { tipoPorNombre } from "@/lib/evidencia";
import { verEvidencias } from "@/app/(app)/registrar/actions";
import { cx } from "./ui";

const LADO_MAX = 1600;
const PESO_SIN_REDUCIR = 350 * 1024;

/**
 * Reduce fotos y capturas antes de subirlas (máx. 1600 px, JPEG): una foto de
 * celular de 4 MB queda en ~250 KB. Así el almacenamiento aguanta años de boletas.
 */
export async function reducirImagen(archivo: File): Promise<File> {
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

/** Una captura pegada llega como «image.png»: se le pone fecha y hora para reconocerla. */
function nombrar(f: File) {
  if (!/^image\.(png|jpe?g|webp)$/i.test(f.name) && f.name) return f;
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const ext = f.type === "image/jpeg" ? "jpg" : f.type === "image/webp" ? "webp" : "png";
  return new File([f], `captura-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${ext}`, { type: f.type });
}

/**
 * Zona de evidencias: además del botón «Subir», se puede arrastrar el archivo
 * (foto, PDF, Excel) o pegar una captura de pantalla con Ctrl+V.
 */
export function ZonaCarga({
  onArchivos,
  disabled,
  conExcel,
  className,
  children,
}: {
  onArchivos: (archivos: File[]) => void;
  disabled?: boolean;
  /** Acepta también Excel (donde se pide un archivo) */
  conExcel?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [encima, setEncima] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const recibir = (lista: File[]) => {
    setAviso(null);
    const validos = lista.map(nombrar).filter((f) => {
      const t = tipoPorNombre(f.name);
      return t && (conExcel || t.tipo !== "excel");
    });
    if (validos.length < lista.length) setAviso(conExcel ? "Solo se aceptan PDF, imágenes o Excel." : "Solo se aceptan PDF o imágenes.");
    if (validos.length) onArchivos(validos);
  };

  if (disabled) return <div className={className}>{children}</div>;
  return (
    <div
      className={cx("rounded-xl transition-[background-color,box-shadow]", encima && "bg-brand/5 ring-2 ring-brand ring-offset-4 ring-offset-card", className)}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setEncima(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setEncima(false);
        recibir(Array.from(e.dataTransfer.files));
      }}
      onPaste={(e) => {
        const archivos = Array.from(e.clipboardData.files);
        if (!archivos.length) return; // texto (un enlace): se pega normal
        e.preventDefault();
        recibir(archivos);
      }}
    >
      {children}
      <div
        tabIndex={0}
        role="button"
        aria-label="Pegar captura o soltar archivo aquí"
        title="Haz clic aquí y pega con Ctrl+V, o arrastra el archivo"
        className="mt-2 flex items-center gap-2 rounded-xl border-[1.5px] border-dashed border-line px-3 py-2 text-[12.5px] text-muted outline-none focus:border-brand focus:bg-brand/5 focus:text-ink-2"
      >
        <ClipboardPaste className="h-4 w-4 shrink-0" />
        <span>
          Arrastra aquí la foto, PDF{conExcel ? " o Excel" : ""}, o haz clic aquí y pega una captura (<kbd className="font-semibold">Ctrl+V</kbd>)
        </span>
      </div>
      {aviso && <p className="mt-1.5 text-[12.5px] text-bad">{aviso}</p>}
    </div>
  );
}

/** Abre un PDF o Excel ya cargado en otra pestaña (enlace temporal firmado). */
export async function abrirArchivo(ruta: string) {
  // La pestaña se abre en el clic (si no, el navegador la bloquea) y luego recibe el enlace
  const w = window.open("", "_blank");
  if (w) w.opener = null;
  try {
    const enlaces = await verEvidencias([ruta]);
    if (w && enlaces[ruta]) w.location.href = enlaces[ruta];
    else w?.close();
  } catch {
    w?.close();
  }
}
