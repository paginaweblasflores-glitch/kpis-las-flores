"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Desplegable } from "@/components/desplegable";

/** Botón de envío: se desactiva mientras guarda, para no crear duplicados al hacer doble clic. */
export function BotonEnviar({ children, className, label, enviando = "Guardando…" }: { children: React.ReactNode; className: string; label?: string; enviando?: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" aria-label={label} title={label} disabled={pending} className={className}>
      {pending ? enviando : children}
    </button>
  );
}

/** Formulario de borrado con confirmación. */
export function FormBorrar({ action, campo, valor, pregunta, children }: { action: (f: FormData) => void; campo: string; valor: string; pregunta: string; children: React.ReactNode }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(pregunta)) e.preventDefault();
      }}
    >
      <input type="hidden" name={campo} value={valor} />
      {children}
    </form>
  );
}

/** Desplegable del sistema para elegir el proyecto dentro del formulario. */
export function SelectorProyecto({ proyectos }: { proyectos: { id: string; nombre: string }[] }) {
  const [id, setId] = useState("");
  return (
    <Desplegable id="actividad-proyecto" name="proyecto_id" ariaLabel="Proyecto" value={id} onChange={setId} placeholder="Selecciona un proyecto" opciones={proyectos.map((p) => ({ value: p.id, label: p.nombre }))} />
  );
}
