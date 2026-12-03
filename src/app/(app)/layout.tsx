import { Sidebar } from "@/components/sidebar";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { esDiaria } from "@/lib/diario";
import { ROL_LABEL, areasVisibles, puedeRegistrar, veTodo, veValidacion } from "@/lib/permisos";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requerirUsuario();
  const [cat, empresaSel] = await Promise.all([obtenerCatalogo(), empresaSeleccionada()]);

  const area = cat.areas.find((a) => a.id === u.area_id);
  const rolLabel = u.rol === "area" && area ? `Responsable · ${area.nombre}` : ROL_LABEL[u.rol];

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        usuario={{ nombre: u.nombre, rolLabel }}
        empresas={cat.empresas}
        empresaSel={empresaSel}
        areas={areasVisibles(u, cat.areas)}
        permisos={{ registrar: puedeRegistrar(u), comparativo: veTodo(u), validacion: veValidacion(u) && cat.areas.some((a) => !esDiaria(a)), gerencia: u.rol === "gerencia" }}
      />
      <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">{children}</main>
    </div>
  );
}
