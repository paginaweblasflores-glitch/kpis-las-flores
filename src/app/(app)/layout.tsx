import { Shell } from "@/components/sidebar";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { esDiaria } from "@/lib/diario";
import { AREAS_CON_CRONOGRAMA } from "@/lib/cronograma";
import { INDICADORES_DEL_MODULO, seccionesDeArea, tieneModulo } from "@/lib/modulos";
import { ROL_LABEL, areasVisibles, puedeRegistrar, veTodo, veValidacion } from "@/lib/permisos";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requerirUsuario();
  const [cat, empresaSel] = await Promise.all([obtenerCatalogo(), empresaSeleccionada()]);

  const area = cat.areas.find((a) => a.id === u.area_id);
  const rolLabel = u.rol === "area" && area ? `Responsable · ${area.nombre}` : ROL_LABEL[u.rol];
  const visibles = areasVisibles(u, cat.areas);
  const modulos = visibles.filter((a) => tieneModulo(a.slug));
  const gerencia = u.rol === "gerencia";
  // Un área con módulo ya no registra los indicadores que su módulo llena
  const porRegistrar = cat.indicadores.filter((i) => i.area_id === u.area_id && !INDICADORES_DEL_MODULO.includes(i.codigo));
  const f = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <Shell
      usuario={{ nombre: u.nombre, rolLabel }}
      empresas={cat.empresas}
      empresaSel={empresaSel}
      areas={visibles}
      modulos={modulos}
      // Si el cronograma ya está dentro del módulo del área, no se repite en «Panel de gerencia»
      conCronograma={visibles.filter((a) => AREAS_CON_CRONOGRAMA.includes(a.slug) && !seccionesDeArea(a.slug).some((x) => x.href === `/cronograma/${a.slug}`))}
      areaUnica={u.rol === "area" && area && tieneModulo(area.slug) ? area : null}
      permisos={{
        panel: !gerencia,
        registrar: puedeRegistrar(u) && porRegistrar.length > 0,
        comparativo: veTodo(u) && !gerencia && cat.empresas.length > 1,
        validacion: veValidacion(u) && !gerencia && cat.areas.some((a) => !esDiaria(a)),
        reportes: !gerencia,
        gerencia,
      }}
      hoy={f.charAt(0).toUpperCase() + f.slice(1)}
    >
      {children}
    </Shell>
  );
}
