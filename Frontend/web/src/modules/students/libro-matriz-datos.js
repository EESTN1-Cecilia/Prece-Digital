/* Libro Matriz con datos reales: cada fila sale de las notas del Boletin Oficial
   guardadas en el servidor (las mismas que cargan los docentes en la planilla y
   ve el alumno en su portal).

   - Una materia aprobada muestra su calificacion definitiva, en numeros y letras,
     el mes y el año en que se aprobo.
   - Lo que todavia no se curso, o no esta aprobado, queda en blanco.
   - En 1°, 2° y 3° el libro informa "TALLER": es el promedio de los tres talleres
     del año (Lenguajes Tecnologicos, Procedimientos Tecnicos y Sistemas
     Tecnologicos) y solo aparece cuando los tres estan aprobados. */

import { PLANES_BOLETIN } from "./components/planes-boletin.js";
import { buscarNota, recalcularNota } from "../boletin/boletin-oficial-datos.js";

export const CLAVES_ANIO = ["primero", "segundo", "tercero", "cuarto", "quinto", "sexto", "septimo"];

const numero = (valor) => {
  const n = parseFloat(String(valor ?? "").replace(",", "."));
  return Number.isNaN(n) ? null : n;
};

export function filaVacia(materia) {
  return { materia, calificacion: "", calificacionTexto: "", condicion: "", mes: "", anio: "", establecimiento: "" };
}

/* Resultado de una materia en el ciclo: { nota, mes, anio } si esta aprobada, o null.
   Aprobada: promedio de los dos informes 7 o mas; o 4 o mas en diciembre o febrero. */
export function resultadoDeMateria(registro, materia, ciclo) {
  const guardada = buscarNota(registro?.notas, materia);
  if (!guardada) return null;
  const nota = recalcularNota({ informe1: guardada.informe1 ?? "", informe2: guardada.informe2 ?? "", intensificacion1: guardada.intensificacion1 ?? "", diciembre: guardada.diciembre ?? "", febrero: guardada.febrero ?? "" });
  const feb = numero(nota.febrero);
  const dic = numero(nota.diciembre);
  const promedio = numero(nota.promedioAnual);
  if (feb !== null) return feb >= 4 ? { nota: feb, mes: "FEB", anio: Number(ciclo) + 1 } : null;
  if (dic !== null) return dic >= 4 ? { nota: dic, mes: "DIC", anio: Number(ciclo) } : null;
  if (promedio !== null && promedio >= 7) return { nota: promedio, mes: "DIC", anio: Number(ciclo) };
  return null;
}

function filaAprobada(materia, resultado, aLetras) {
  const calificacion = resultado.nota.toFixed(2);
  return {
    materia,
    calificacion,
    calificacionTexto: aLetras ? aLetras(calificacion) : calificacion,
    condicion: "REGULAR",
    mes: resultado.mes,
    anio: String(resultado.anio),
    establecimiento: "ESTE ESTABLECIMIENTO"
  };
}

/* TALLER del ciclo basico: los tres talleres del año aprobados -> su promedio. */
export function resultadoTaller(registro, anioEstudio, ciclo) {
  const partes = PLANES_BOLETIN[anioEstudio]?.tcoEspecifica ?? [];
  if (partes.length === 0) return null;
  const resultados = partes.map((materia) => resultadoDeMateria(registro, materia, ciclo));
  if (resultados.some((r) => !r)) return null;
  const nota = Math.round((resultados.reduce((suma, r) => suma + r.nota, 0) / resultados.length) * 100) / 100;
  const ultimo = resultados.reduce((a, b) => (b.anio > a.anio || (b.anio === a.anio && b.mes === "FEB") ? b : a));
  return { nota, mes: ultimo.mes, anio: ultimo.anio };
}

/**
 * Filas de un año del libro matriz.
 * `materiasLibro`: los nombres tal como van en el libro (con "TALLER" en 1° a 3°).
 * `registro`: lo que devuelve el servidor para ese ciclo (o null si no lo curso).
 */
export function filasDelAnio(materiasLibro, anioEstudio, registro, ciclo, aLetras) {
  return materiasLibro.map((materia) => {
    if (!registro) return filaVacia(materia);
    const esTaller = anioEstudio <= 3 && /^TALLER$/i.test(String(materia).trim());
    const resultado = esTaller ? resultadoTaller(registro, anioEstudio, ciclo) : resultadoDeMateria(registro, materia, ciclo);
    return resultado ? filaAprobada(materia, resultado, aLetras) : filaVacia(materia);
  });
}
