import { Sidebar } from "@/components/sidebar";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo, obtenerDataset } from "@/lib/data";
import { alcance, calcularAlertas } from "@/lib/alertas";
import { periodoPorDefecto } from "@/lib/format";
import { ROL_LABEL, areasVisibles, puedeRegistrar, veTodo, veValidacion } from "@/lib/permisos";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requerirUsuario();
  const [cat, empresaSel, ds] = await Promise.all([obtenerCatalogo(), empresaSeleccionada(), obtenerDataset()]);
  const dsPropio = u.rol !== "gerencia" ? await obtenerDataset(true) : null;

  const { empresas, areas } = alcance(u, cat, empresaSel);
  const { anio, mes } = periodoPorDefecto();
  const avisos = calcularAlertas(cat, ds, dsPropio, u, empresas, areas, anio, mes).filter((a) => a.severidad !== "baja").length;
  const pendientesValidacion = ds.registros.filter((r) => r.estado === "enviado").length;

  const area = cat.areas.find((a) => a.id === u.area_id);
  const rolLabel = u.rol === "area" && area ? `Responsable · ${area.nombre}` : ROL_LABEL[u.rol];

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        usuario={{ nombre: u.nombre, rolLabel }}
        empresas={cat.empresas}
        empresaSel={empresaSel}
        areas={areasVisibles(u, cat.areas)}
        permisos={{ registrar: puedeRegistrar(u), comparativo: veTodo(u), validacion: veValidacion(u) }}
        pendientesValidacion={veValidacion(u) ? pendientesValidacion : 0}
        avisos={avisos}
      />
      <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">{children}</main>
    </div>
  );
}
