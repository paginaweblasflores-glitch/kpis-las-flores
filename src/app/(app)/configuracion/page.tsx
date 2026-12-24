import Link from "next/link";
import { CircleUser, History, Target, UserCheck, Users } from "lucide-react";
import { requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { db } from "@/lib/supabase";
import { param, type SearchParams } from "@/lib/periodo";
import { fmtFecha, periodoLabel } from "@/lib/format";
import { administraAparte, ROL_LABEL, gestionaMetas, gestionaUsuarios, puedeRegistrar, veHistorial, veTodo } from "@/lib/permisos";
import { Card, PageHeader, cx } from "@/components/ui";
import { UsuariosAdmin } from "./usuarios-admin";
import { MetasAdmin } from "./metas-admin";
import { ResponsableForm } from "./responsable-form";
import { ClaveForm } from "./clave-form";
import { InstalarApp } from "./instalar-app";
import { Panel } from "@/components/gc/ui";
import type { Usuario } from "@/lib/types";

export const metadata = { title: "Configuración" };

export default async function ConfiguracionPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const u = await requerirUsuario();
  const cat = await obtenerCatalogo();

  const tabs = [
    { key: "cuenta", label: "Cuenta", icon: CircleUser, ver: true },
    { key: "responsable", label: "Responsable del área", icon: UserCheck, ver: puedeRegistrar(u) },
    { key: "usuarios", label: "Usuarios", icon: Users, ver: u.rol !== "area" },
    { key: "metas", label: "Metas y semáforos", icon: Target, ver: true },
    { key: "historial", label: "Historial", icon: History, ver: veHistorial(u) },
  ].filter((t) => t.ver);
  const tab = tabs.find((t) => t.key === param(sp, "tab"))?.key ?? tabs[0].key;

  // Quien lleva solo algunos negocios no ve usuarios ni movimientos de los otros
  // (Administración de un negocio aparte tampoco ve a quienes atienden a toda la corporación)
  const aparte = administraAparte(u);
  const comparteNegocio = (x: { negocios?: number[] | null } | null) => !u.negocios || (!x?.negocios ? !aparte : x.negocios.some((n) => u.negocios!.includes(n)));
  let usuarios: Usuario[] = [];
  if (tab === "usuarios") {
    const campos = "id, usuario, nombre, cargo, rol, area_id, activo, ultimo_acceso";
    // "responsable" existe tras ejecutar database/05_responsable.sql
    const conNegocios = await db().from("usuarios").select(`${campos}, responsable, negocios`).order("usuario");
    const conResp = conNegocios.error ? await db().from("usuarios").select(`${campos}, responsable`).order("usuario") : conNegocios;
    const res = conResp.error ? await db().from("usuarios").select(campos).order("usuario") : conResp;
    // La fecha se formatea en el servidor para que el navegador muestre exactamente el mismo texto
    usuarios = ((res.data ?? []) as Usuario[]).filter(comparteNegocio).map((x) => ({ ...x, ultimo_acceso: x.ultimo_acceso ? fmtFecha(x.ultimo_acceso, true) : null }));
  }

  let responsable = "";
  if (tab === "responsable") {
    const { data, error } = await db().from("usuarios").select("responsable").eq("id", u.id).maybeSingle();
    responsable = error ? "" : (data?.responsable ?? "");
  }

  let historial: { id: number; accion: string; creado_en: string; usuario: string; detalle: Record<string, unknown> | null; ref: string }[] = [];
  if (tab === "historial") {
    const { data } = await db()
      .from("auditoria")
      .select(`id, accion, creado_en, detalle, usuarios(nombre${u.negocios ? ", negocios" : ""}), registros(anio, mes, empresa_id, area_id)`)
      .order("creado_en", { ascending: false })
      .limit(200);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- filas con relaciones embebidas de PostgREST
    const filas = (data ?? []) as unknown as Record<string, any>[];
    const esSuyo = (h: (typeof filas)[number]) =>
      !u.negocios ||
      (h.registros
        ? cat.empresas.some((e) => e.id === h.registros.empresa_id) && (!aparte || cat.areas.some((a) => a.id === h.registros.area_id))
        : !aparte && typeof h.detalle?.empresa === "string" ? cat.empresas.some((e) => e.nombre === h.detalle.empresa) : comparteNegocio(h.usuarios));
    historial = filas.filter(esSuyo).map((h) => ({
      id: h.id,
      accion: h.accion,
      creado_en: h.creado_en,
      detalle: h.detalle,
      usuario: h.usuarios?.nombre ?? "—",
      ref: h.registros
        ? `${cat.areas.find((a) => a.id === h.registros.area_id)?.nombre} · ${cat.empresas.find((e) => e.id === h.registros.empresa_id)?.nombre} · ${periodoLabel(h.registros.anio, h.registros.mes)}`
        : "",
    }));
  }

  const areasMetas = veTodo(u)
    ? cat.areas
    : u.area_id
      ? cat.areas.filter((a) => a.id === u.area_id)
      : [];
  const idsAreasMetas = new Set(areasMetas.map((a) => a.id));
  const indicadoresMetas = cat.indicadores.filter((i) => idsAreasMetas.has(i.area_id));

  return (
    <div className="w-full">
      <PageHeader title="Configuración" />

      <div className="mb-5 flex flex-wrap gap-1 rounded-xl border border-line bg-white p-1 shadow-card sm:inline-flex">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/configuracion?tab=${t.key}`}
            className={cx(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[14px] font-semibold transition",
              tab === t.key ? "bg-brand text-white" : "text-ink-2 hover:bg-canvas",
            )}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </Link>
        ))}
      </div>


      {tab === "cuenta" && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Panel titulo="Mi cuenta">
            <div className="flex items-center gap-3.5 px-5 py-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-md bg-brand-500 text-[16px] font-bold text-white" aria-hidden>
                {u.nombre.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold">{u.nombre}</p>
                <p className="text-[13px] text-muted">{u.cargo ?? ROL_LABEL[u.rol]}</p>
              </div>
            </div>
            <dl className="divide-y divide-line border-t border-line text-[14px]">
              {[
                ["Usuario", u.usuario],
                ["Rol", ROL_LABEL[u.rol]],
                ["Área", cat.areas.find((a) => a.id === u.area_id)?.nombre ?? "Todas"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-5 py-2.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="min-w-0 truncate font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-line px-5 py-4">
              <InstalarApp />
            </div>
          </Panel>
          <Panel titulo="Cambiar contraseña">
            <ClaveForm />
          </Panel>
        </div>
      )}

      {tab === "responsable" && (
        <ResponsableForm inicial={responsable} area={cat.areas.find((a) => a.id === u.area_id)?.nombre ?? ""} />
      )}

      {tab === "usuarios" && <UsuariosAdmin usuarios={usuarios} areas={cat.areas} empresas={cat.empresas} editable={gestionaUsuarios(u)} miId={u.id} />}

      {tab === "metas" && (
        <MetasAdmin
          indicadores={indicadoresMetas}
          areas={areasMetas}
          metas={cat.metas.filter((m) => m.empresa_id === null)}
          editable={gestionaMetas(u)}
        />
      )}

      {tab === "historial" && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead>
                <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
                  <th className="px-5 py-2.5 font-semibold">Fecha</th>
                  <th className="px-3 py-2.5 font-semibold">Usuario</th>
                  <th className="px-3 py-2.5 font-semibold">Acción</th>
                  <th className="px-3 py-2.5 font-semibold">Registro</th>
                  <th className="px-3 py-2.5 font-semibold">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((h) => (
                  <tr key={h.id} className="border-b border-line-2 align-top last:border-0">
                    <td className="whitespace-nowrap px-5 py-2 text-ink-2">{fmtFecha(h.creado_en, true)}</td>
                    <td className="px-3 py-2 font-medium text-ink">{h.usuario}</td>
                    <td className="px-3 py-2 text-ink">{ACCIONES[h.accion] ?? h.accion}</td>
                    <td className="px-3 py-2 text-ink-2">{h.ref}</td>
                    <td className="max-w-[360px] px-3 py-2 text-muted">{resumenDetalle(h.detalle)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

const ACCIONES: Record<string, string> = {
  inicio_sesion: "Inicio de sesión",
  creado: "Creado",
  guardado: "Guardado",
  enviado: "Enviado",
  validado: "Validado",
  observado: "Observado",
  reabierto: "Reabierto",
  usuario: "Usuarios",
  meta: "Metas",
  responsable: "Responsable designado",
  "registro diario": "Registro diario",
  "registro corregido": "Registro corregido",
  "registro borrado": "Registro borrado",
};

function resumenDetalle(d: Record<string, unknown> | null) {
  if (!d) return "";
  if (typeof d.indicador === "string" && typeof d.fecha === "string") {
    return [d.indicador, d.empresa, String(d.fecha).split("-").reverse().join("/")].filter(Boolean).join(" · ");
  }
  if (typeof d.motivo === "string") return `Motivo: ${d.motivo}`;
  if (Array.isArray(d.cambios)) {
    const c = d.cambios as { indicador: string; campo: string; antes: unknown; despues: unknown }[];
    if (!c.length) return "Sin cambios en cifras";
    return c
      .slice(0, 3)
      .map((x) => `${x.indicador} · ${x.campo}: ${x.antes ?? "vacío"} → ${x.despues ?? "vacío"}`)
      .join(" | ") + (c.length > 3 ? ` | +${c.length - 3}` : "");
  }
  if ("despues" in d) return `${d.antes ?? "sin responsable"} → ${d.despues}`;
  if (typeof d.evento === "string") return `${d.evento}${d.usuario ? `: ${d.usuario}` : ""}`;
  if (d.demo) return "Dato de demostración";
  if ("meta" in d) return `Meta ${d.operador} ${d.meta} · ${d.activo ? "activa" : "inactiva"}`;
  return "";
}
