import { spawnSync } from "node:child_process";
import { basename, dirname, extname, resolve } from "node:path";
import { existsSync, renameSync, statSync, unlinkSync } from "node:fs";

const [entradaArg, salidaArg] = process.argv.slice(2);

if (!entradaArg || process.argv.length > 4) {
  console.error("Uso: npm run comprimir:pdf -- <entrada.pdf> [salida.pdf]");
  process.exit(1);
}

const entrada = resolve(entradaArg);
const salida = resolve(salidaArg ?? `${dirname(entrada)}/${basename(entrada, extname(entrada))}-optimizado.pdf`);
const mismasRutas = process.platform === "win32"
  ? entrada.toLowerCase() === salida.toLowerCase()
  : entrada === salida;

if (extname(entrada).toLowerCase() !== ".pdf" || extname(salida).toLowerCase() !== ".pdf") {
  console.error("La entrada y la salida deben tener extensión .pdf.");
  process.exit(1);
}
if (mismasRutas) {
  console.error("La salida debe ser distinta al original para conservar el archivo fuente.");
  process.exit(1);
}
if (!existsSync(entrada)) {
  console.error(`No existe el archivo: ${entrada}`);
  process.exit(1);
}

const temporal = `${salida}.${process.pid}.tmp.pdf`;
try {
  const resultado = spawnSync(
    "qpdf",
    ["--stream-data=compress", "--recompress-flate", "--compression-level=9", "--object-streams=generate", entrada, temporal],
    { encoding: "utf8" },
  );
  if (resultado.error) {
    throw new Error("No se encontró qpdf. Instálalo y asegúrate de que esté disponible en PATH.");
  }
  if (resultado.status !== 0) {
    throw new Error(resultado.stderr.trim() || "qpdf no pudo procesar el archivo.");
  }

  const originalBytes = statSync(entrada).size;
  const comprimidoBytes = statSync(temporal).size;
  if (comprimidoBytes >= originalBytes) {
    console.log("El PDF ya está optimizado; no se generó una copia más grande.");
    process.exitCode = 0;
  } else {
    renameSync(temporal, salida);
    console.log(`${salida}: ${originalBytes} → ${comprimidoBytes} bytes`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "No se pudo comprimir el PDF.");
  process.exitCode = 1;
} finally {
  if (existsSync(temporal)) unlinkSync(temporal);
}
