"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Users, X } from "lucide-react";
import { Card, CardHeader, btn, cx, inputCls } from "@/components/ui";
import { ROL_LABEL } from "@/lib/permisos";
import { Desplegable } from "@/components/desplegable";
import { guardarUsuario, type DatosUsuario } from "./actions";
import type { Area, Empresa, Rol, Usuario } from "@/lib/types";

const VACIO: DatosUsuario = { usuario: "", nombre: "", cargo: "", rol: "area", area_id: null, negocios: null, activo: true, password: "" };

export function UsuariosAdmin({ usuarios, areas, empresas, editable, miId }: { usuarios: Usuario[]; areas: Area[]; empresas: Empresa[]; editable: boolean; miId: string }) {
  const [form, setForm] = useState<DatosUsuario | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pendiente, start] = useTransition();
  const router = useRouter();

  const guardar = () => {
    if (!form) return;
    start(async () => {
      const r = await guardarUsuario(form);
      setMsg({ ok: r.ok, t: r.ok ? r.mensaje! : r.error! });
      if (r.ok) {
        setForm(null);
        router.refresh();
      }
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <CardHeader
          icon={<Users className="h-[18px] w-[18px]" />}
          title="Usuarios del sistema"
          subtitle={editable ? undefined : "Solo lectura"}
          right={
            editable && (
              <button
                onClick={() => {
                  setMsg(null);
                  setForm({ ...VACIO });
                }}
                className={btn.primary}
              >
                <Plus className="h-4 w-4" /> Nuevo usuario
              </button>
            )
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="border-b border-line-2 text-left text-[11px] uppercase tracking-wider text-muted">
                <th className="px-5 py-2.5 font-semibold">Usuario</th>
                <th className="px-3 py-2.5 font-semibold">Rol</th>
                <th className="px-3 py-2.5 font-semibold">Área</th>
                <th className="px-3 py-2.5 font-semibold">Negocios</th>
                <th className="px-3 py-2.5 font-semibold">Responsable</th>
                <th className="px-3 py-2.5 font-semibold">Último acceso</th>
                <th className="px-3 py-2.5 font-semibold">Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id} className="border-b border-line-2 last:border-0">
                  <td className="px-5 py-2.5">
                    <p className="font-semibold text-ink">{u.usuario}</p>
                    <p className="text-[11.5px] text-muted">{u.cargo}</p>
                  </td>
                  <td className="px-3 py-2.5 text-ink-2">{ROL_LABEL[u.rol]}</td>
                  <td className="px-3 py-2.5 text-ink-2">{areas.find((a) => a.id === u.area_id)?.nombre ?? "Todas"}</td>
                  <td className="px-3 py-2.5 text-ink-2">{u.negocios ? empresas.filter((e) => u.negocios!.includes(e.id)).map((e) => e.nombre).join(", ") : "Todos"}</td>
                  <td className="px-3 py-2.5 text-ink-2">{u.responsable ?? <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-2.5 text-ink-2">{u.ultimo_acceso ?? "—"}</td>
                  <td className="px-3 py-2.5">
                    <span className={cx("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", u.activo ? "bg-ok-50 text-ok" : "bg-line-2 text-muted")}>
                      {u.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {editable && (
                      <button
                        onClick={() => {
                          setMsg(null);
                          setForm({
                            id: u.id,
                            usuario: u.usuario,
                            nombre: u.nombre,
                            cargo: u.cargo ?? "",
                            rol: u.rol,
                            area_id: u.area_id,
                            negocios: u.negocios ?? null,
                            activo: u.activo ?? true,
                            password: "",
                          });
                        }}
                        aria-label={`Editar ${u.usuario}`}
                        className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-canvas"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div>
        {msg && <p className={cx("mb-3 rounded-xl p-3 text-[13px]", msg.ok ? "bg-ok-50 text-ok" : "bg-bad-50 text-bad")}>{msg.t}</p>}
        {form && (
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-ink">{form.id ? "Editar usuario" : "Nuevo usuario"}</h3>
              <button onClick={() => setForm(null)} aria-label="Cerrar" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-canvas">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <Campo label="Usuario (como aparece en el inicio de sesión)">
                <input className={inputCls} value={form.usuario} onChange={(e) => setForm({ ...form, usuario: e.target.value })} />
              </Campo>
              <Campo label="Nombre">
                <input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
              </Campo>
              <Campo label="Cargo">
                <input className={inputCls} value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} />
              </Campo>
              <Campo label="Rol">
                <Desplegable
                  ariaLabel="Rol"
                  value={form.rol}
                  onChange={(v) => setForm({ ...form, rol: v as Rol })}
                  disabled={form.id === miId}
                  opciones={(Object.keys(ROL_LABEL) as Rol[]).map((r) => ({ value: r, label: ROL_LABEL[r] }))}
                />
              </Campo>
              {form.rol !== "gerencia" && (
                <Campo label="Área">
                  <Desplegable
                    ariaLabel="Área"
                    value={form.area_id ? String(form.area_id) : ""}
                    onChange={(v) => setForm({ ...form, area_id: v ? Number(v) : null })}
                    opciones={areas.map((a) => ({ value: String(a.id), label: a.nombre }))}
                  />
                </Campo>
              )}
              {(form.rol === "area" || form.rol === "administracion") && (
                <fieldset>
                  <legend className="mb-1 block text-[12.5px] font-semibold text-ink">Negocios que lleva</legend>
                  <div className="space-y-1.5">
                    {empresas.map((e) => {
                      const suyos = form.negocios ?? empresas.map((x) => x.id);
                      return (
                        <label key={e.id} className="flex items-center gap-2 text-[13px] text-ink">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#2c5967]"
                            checked={suyos.includes(e.id)}
                            onChange={(ev) => setForm({ ...form, negocios: ev.target.checked ? [...suyos, e.id] : suyos.filter((x) => x !== e.id) })}
                          />
                          {e.nombre}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              <Campo label={form.id ? "Nueva contraseña (dejar vacío para no cambiar)" : "Contraseña"}>
                <input type="password" autoComplete="new-password" className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </Campo>
              <label className="flex items-center gap-2 text-[13px] font-medium text-ink">
                <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="h-4 w-4 accent-[#2e5e4e]" disabled={form.id === miId} />
                Usuario activo
              </label>
              <button onClick={guardar} disabled={pendiente} className={cx(btn.primary, "w-full")}>
                {pendiente ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-[12.5px] font-semibold text-ink">{label}</label>
      {children}
    </div>
  );
}
