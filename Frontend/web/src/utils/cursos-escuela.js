/* Cursos de la escuela (año, división, turno y tecnicatura). Refleja el catálogo
   del servidor (Backend/modules/students/catalogo.mjs); el servidor vuelve a validar. */

export const INFORMATICA = "Técnico en Informática";
export const PROGRAMACION = "Técnico en Programación";

/* [año, división, turno, tecnicatura] */
const DIVISIONES = [
  [1, "1", "mañana", null], [1, "2", "mañana", null], [1, "3", "tarde", null], [1, "4", "tarde", null], [1, "6", "mañana", null],
  [2, "1", "mañana", null], [2, "2", "mañana", null], [2, "3", "tarde", null], [2, "4", "tarde", null], [2, "6", "mañana", null],
  [3, "1", "mañana", null], [3, "2", "mañana", null], [3, "3", "tarde", null], [3, "4", "tarde", null], [3, "6", "mañana", null],
  [4, "1", "mañana", INFORMATICA], [4, "2", "tarde", INFORMATICA], [4, "3", "mañana", PROGRAMACION], [4, "4", "tarde", PROGRAMACION],
  [5, "1", "mañana", INFORMATICA], [5, "2", "tarde", INFORMATICA], [5, "3", "mañana", PROGRAMACION], [5, "4", "tarde", PROGRAMACION],
  [6, "1", "mañana", INFORMATICA], [6, "2", "tarde", INFORMATICA], [6, "3", "mañana", PROGRAMACION], [6, "4", "tarde", PROGRAMACION],
  [7, "1", "mañana", INFORMATICA], [7, "2", "tarde", PROGRAMACION], [7, "3", "mañana", PROGRAMACION]
];

export const CURSOS_ESCUELA = DIVISIONES.map(([anio, division, turno, tecnicatura]) => ({ anio, division, turno, tecnicatura, clave: `${anio}°${division}` }));

export function divisionesDeAnio(anio) {
  return CURSOS_ESCUELA.filter((curso) => curso.anio === Number(anio));
}

export function buscarCursoEscuela(anio, division) {
  return CURSOS_ESCUELA.find((curso) => curso.anio === Number(anio) && curso.division === String(division)) ?? null;
}

/* Materias de taller (se dictan por grupo de taller, no a todo el curso): la
   regla vive en Shared para que el servidor y la web clasifiquen igual. */
export { esMateriaDeTaller } from "../../../../Shared/src/materias-taller.mjs";
