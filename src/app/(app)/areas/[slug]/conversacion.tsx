"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, MessageSquareText, Send } from "lucide-react";
import { btn, btnSm, cx, labelCls, textareaCls } from "@/components/ui";
import type { Comentario } from "@/lib/comentarios";
import { comentarIndicador } from "./comentario-actions";

/** Comentarios de Gerencia sobre un indicador en un negocio, y las respuestas del área. */
export function Conversacion({
  indicadorId,
  empresaId,
  area,
  mensajes,
  soy,
  abierta,
}: {
  indicadorId: number;
  empresaId: number;
  area: string;
  mensajes: Comentario[];
  /** Administración lee los comentarios de sus áreas, sin escribir */
  soy: "gerencia" | "area" | "lector";
  /** Se llegó desde un aviso: se muestra y se abre para responder */
  abierta: boolean;
}) {
  const router = useRouter();
  const caja = useRef<HTMLDivElement>(null);
  const [escribiendo, setEscribiendo] = useState(abierta);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  useEffect(() => {
    if (abierta) caja.current?.scrollIntoView({ block: "center" });
  }, [abierta]);

  const ultimo = mensajes.at(-1);
  if (!ultimo && soy !== "gerencia") return null;
  const enviar = (conforme: boolean) => {
    setError(null);
    start(async () => {
      const r = await comentarIndicador({ indicadorId, empresaId, texto, conforme }).catch(() => ({ ok: false, error: "No se pudo enviar. Revisa tu conexión." }));
      if (!r.ok) return setError(r.error ?? "No se pudo enviar.");
      setTexto("");
      setEscribiendo(false);
      router.refresh();
    });
  };
  const campo = `comentario-${indicadorId}`;
  const puedeConformar = soy === "gerencia" && ultimo && ultimo.tipo !== "conforme";

  return (
    <div ref={caja} className="no-print border-t border-line-2 px-5 py-4">
      {ultimo && (
        <>
          <h3 className="flex items-center gap-2 text-[14px] font-bold text-ink">
            <MessageSquareText className="h-4 w-4 text-brand" aria-hidden /> Comentarios de Gerencia
          </h3>
          <ol className="mt-3 max-h-[360px] max-w-[760px] space-y-3 overflow-y-auto">
            {mensajes.map((m) => (
              <li key={m.id} className={cx("rounded-lg px-3.5 py-2.5", m.de_gerencia ? "bg-brand-50" : "ml-6 border border-line-2")}>
                <p className="text-[12px] text-ink-2">
                  <span className="font-semibold text-ink">{m.autor}</span> · {m.fecha}
                </p>
                {m.tipo === "conforme" && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[14px] font-semibold text-ok">
                    <CheckCircle2 className="h-4 w-4" aria-hidden /> Conforme
                  </p>
                )}
                {m.texto && <p className="mt-0.5 text-[14px] whitespace-pre-line text-ink [overflow-wrap:anywhere]">{m.texto}</p>}
              </li>
            ))}
          </ol>
        </>
      )}

      {soy !== "lector" &&
        (escribiendo ? (
          <form
            className={cx("max-w-[760px]", ultimo && "mt-4")}
            onSubmit={(e) => {
              e.preventDefault();
              enviar(false);
            }}
          >
            <label htmlFor={campo} className={labelCls}>
              {soy === "area" ? "Tu respuesta a Gerencia" : `Mensaje para ${area}`}
            </label>
            <textarea
              id={campo}
              rows={3}
              maxLength={1000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className={textareaCls}
              placeholder={soy === "area" ? "Ej.: ya corregimos el dato; esta semana retomamos las publicaciones" : "Ej.: veníamos creciendo y este mes no. ¿Qué pasó?"}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="submit" disabled={pendiente || !texto.trim()} className={btn.primary}>
                <Send className="h-4 w-4" /> {pendiente ? "Enviando…" : "Enviar"}
              </button>
              <button type="button" onClick={() => setEscribiendo(false)} className={btn.ghost}>
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <div className={cx("flex flex-wrap gap-2", ultimo && "mt-4")}>
            <button type="button" onClick={() => setEscribiendo(true)} className={btnSm.secondary}>
              <MessageSquareText className="h-4 w-4" /> {soy === "area" ? "Responder" : ultimo ? "Escribir" : `Comentar a ${area}`}
            </button>
            {puedeConformar && (
              <button type="button" disabled={pendiente} onClick={() => enviar(true)} className={btnSm.ok}>
                <CheckCircle2 className="h-4 w-4" /> Dar conforme
              </button>
            )}
          </div>
        ))}
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
