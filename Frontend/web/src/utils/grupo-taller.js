/* Grupos de taller: un grupo es una parte de una division (p. ej. el 4° 3° se
   divide en dos grupos de taller). La jefatura guarda el grupo en el legajo de
   cada alumno (grupoTaller) y la catedra del docente de taller trae el mismo
   codigo. Se comparan sin importar mayusculas, la palabra "Grupo", espacios ni
   si se escribio con coma o punto ("4,5" = "Grupo 4.5"). */

export function normalizarGrupo(valor) {
  return String(valor ?? "")
    .toLowerCase()
    .replace(/grupo/g, "")
    .replace(/,/g, ".")
    .replace(/\s+/g, "")
    .trim();
}

/* Alumnos de un grupo de taller. Sin grupo devuelve la lista completa. */
export function alumnosDelGrupo(alumnos, grupo) {
  const buscado = normalizarGrupo(grupo);
  if (!buscado) return alumnos;
  return (alumnos ?? []).filter((alumno) => normalizarGrupo(alumno?.grupoTaller) === buscado);
}
