/* Nombres de materia para sugerir al escribir: las que ya estan guardadas en la
   grilla de catedras (base de datos) y las del plan de estudios de 1° a 7°.
   Se agrupan por clave (sin tildes, sin el numero del año) para no repetir
   "MATEMÁTICA" y "Matemática"; gana como se escribio en la grilla. */
import { claveMateria, materiasDelPlan } from "../../../../Shared/src/planes-boletin.mjs";

export function sugerenciasDeMaterias(catedras = []) {
  const porClave = new Map();
  const agregar = (nombre) => {
    const texto = String(nombre ?? "").trim().replace(/\s+/g, " ");
    if (!texto) return;
    const clave = `${claveMateria(texto)}|${(texto.match(/\b[1-7]$/) || [""])[0]}`;
    if (!porClave.has(clave)) porClave.set(clave, texto);
  };
  (catedras ?? []).forEach((catedra) => agregar(catedra?.materia));
  for (let anio = 1; anio <= 7; anio += 1) materiasDelPlan(anio).forEach(agregar);
  return [...porClave.values()].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
}
