import { Check, Clock, MessageSquareWarning } from "lucide-react";
import { cx } from "./ui";
import type { Revision } from "@/lib/types";

const ESTILO = {
  pendiente: { label: "Por validar", cls: "text-muted", Icono: Clock },
  validado: { label: "Validado", cls: "text-ok", Icono: Check },
  observado: { label: "Observado", cls: "text-bad", Icono: MessageSquareWarning },
};

/** Cómo va un registro en la validación de Administración. Los registros anteriores a la validación no llevan estado. */
export function RevisionEstado({ revision, className }: { revision: Revision | null | undefined; className?: string }) {
  if (!revision) return null;
  const { label, cls, Icono } = ESTILO[revision.estado];
  return (
    <span title={revision.motivo ?? undefined} className={cx("inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold", cls, className)}>
      <Icono className="h-3.5 w-3.5" aria-hidden /> {label}
    </span>
  );
}
