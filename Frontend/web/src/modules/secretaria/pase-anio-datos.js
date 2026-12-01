/* Datos del pase de año: cursos de la escuela, divisiones de destino y
   tecnicaturas. Refleja el catálogo del servidor
   (Backend/modules/students/catalogo.mjs); el servidor vuelve a validar todo. */

import { CURSOS_ESCUELA, INFORMATICA, PROGRAMACION } from "../../utils/cursos-escuela.js";

export { INFORMATICA, PROGRAMACION };
export const CURSO_FINAL = 7;
export const CURSOS = CURSOS_ESCUELA;

export function etiquetaCurso(anio, division) {
  return `${anio}° ${division}`;
}

export function buscarCurso(anio, division) {
  return CURSOS.find((curso) => curso.anio === Number(anio) && curso.division === String(division)) ?? null;
}

/* Cursos agrupados por año, para elegir el curso de origen. */
export function cursosPorAnio() {
  const grupos = new Map();
  for (const curso of CURSOS) {
    if (!grupos.has(curso.anio)) grupos.set(curso.anio, []);
    grupos.get(curso.anio).push(curso);
  }
  return [...grupos.entries()].map(([anio, cursos]) => ({ anio, cursos }));
}

/* Divisiones del año siguiente. Desde 3.° el destino tiene tecnicatura:
   se agrupan por tecnicatura para elegir primero la tecnicatura y después el curso. */
export function destinosPara(anio) {
  const siguiente = Number(anio) + 1;
  return CURSOS.filter((curso) => curso.anio === siguiente);
}

export function tieneTecnicatura(anio) {
  return Number(anio) + 1 >= 4 && Number(anio) < CURSO_FINAL;
}

export function tecnicaturasDestino(anio) {
  return [...new Set(destinosPara(anio).map((curso) => curso.tecnicatura).filter(Boolean))];
}

/* Destino sugerido: la misma división si existe en el año siguiente; si el
   origen ya tiene tecnicatura, una división de esa tecnicatura. */
export function destinoSugerido(anio, division, tecnicatura = null) {
  const opciones = destinosPara(anio).filter((curso) => !tecnicatura || curso.tecnicatura === tecnicatura);
  if (opciones.length === 0) return null;
  return opciones.find((curso) => curso.division === String(division)) ?? opciones[0];
}

/* Ciclo lectivo que se cierra: hasta febrero todavía se cierra el del año anterior. */
export function cicloQueTermina(fecha = new Date()) {
  return fecha.getMonth() < 2 ? fecha.getFullYear() - 1 : fecha.getFullYear();
}

export function textoResultado(resultado) {
  if (!resultado) return "";
  const { tipo, exitosos, fallidos, destino } = resultado;
  const alumnos = (n) => `${n} ${n === 1 ? "alumno" : "alumnos"}`;
  const hecho = tipo === "egreso"
    ? `${alumnos(exitosos)} ${exitosos === 1 ? "pasó" : "pasaron"} a Egresados.`
    : `${alumnos(exitosos)} ${exitosos === 1 ? "pasó" : "pasaron"} a ${etiquetaCurso(destino.curso, destino.division)}${destino.tecnicatura ? ` (${destino.tecnicatura})` : ""}.`;
  return fallidos > 0 ? `${hecho} ${alumnos(fallidos)} no se ${fallidos === 1 ? "pudo" : "pudieron"} pasar.` : hecho;
}
