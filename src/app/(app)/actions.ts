"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { EMPRESA_COOKIE, opcionesCookie } from "@/lib/session";
import { requerirUsuario } from "@/lib/auth";

export async function cambiarEmpresa(slug: string) {
  await requerirUsuario();
  const store = await cookies();
  store.set(EMPRESA_COOKIE, slug || "global", { ...opcionesCookie, httpOnly: false, maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}
