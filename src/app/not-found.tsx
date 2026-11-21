import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 text-center">
      <div>
        <p className="text-[13px] font-bold uppercase tracking-widest text-brand">404</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">Página no encontrada</h1>
        <Link href="/" className="mt-5 inline-flex h-10 items-center rounded-xl bg-brand px-4 text-[13.5px] font-semibold text-white">
          Volver al panel
        </Link>
      </div>
    </main>
  );
}
