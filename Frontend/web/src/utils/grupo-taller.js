/* Grupos de taller: un grupo es una parte de una division (p. ej. el 4° 3° se
   divide en dos grupos de taller). La jefatura guarda el grupo en el legajo de
   cada alumno (grupoTaller) y la catedra del docente de taller trae el mismo
   codigo. Se comparan sin importar mayusculas, la palabra "Grupo", espacios ni
   si se escribio con coma o punto ("4,5" = "Grupo 4.5"). */

/* Valores que en la grilla significan "sin grupo de taller". */
const SIN_GRUPO = new Set(["", "-", "—", "–", "ninguno", "sin", "singrupo", "n/a", "na", "no"]);

export function normalizarGrupo(valor) {
  const limpio = String(valor ?? "")
    .toLowerCase()
    .replace(/grupo/g, "")
    .replace(/,/g, ".")
    .replace(/\s+/g, "")
    .trim();
  return SIN_GRUPO.has(limpio) ? "" : limpio;
}

/* El grupo tal como se muestra ("4.5"), o "" si la catedra no es de taller. */
export function grupoDeCatedra(valor) {
  return normalizarGrupo(valor) ? String(valor).trim() : "";
}

/* Alumnos de un grupo de taller. Sin grupo devuelve la lista completa. */
export function alumnosDelGrupo(alumnos, grupo) {
  const buscado = normalizarGrupo(grupo);
  if (!buscado) return alumnos;
  return (alumnos ?? []).filter((alumno) => normalizarGrupo(alumno?.grupoTaller) === buscado);
}
