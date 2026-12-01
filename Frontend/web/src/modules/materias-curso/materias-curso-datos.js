/* Une las cátedras (materias con docente asignado) con las materias de cada curso
   cargadas en la base, así la supervisión muestra TODAS las materias del curso:
   las que no tienen docente aparecen como "Sin asignar". Sin React: se prueba con node --test. */

import { claveMateria } from "../../../../../Shared/src/planes-boletin.mjs";

function numero(texto) {
  return String(texto ?? "").replace(/\D/g, "");
}

export function claveCatedra(anio, division, materia) {
  return `${numero(anio)}-${numero(division)}-${claveMateria(materia)}`;
}

/* `catedras`: [{ anio, numDivision, materia, profesor, ... }]
   `materiasCurso`: [{ id, anio, division, materia, tipo, orden }]
   `turnos`: Map "anio-division" -> turno */
export function unirConMateriasDelCurso(catedras = [], materiasCurso = [], turnos = new Map()) {
  const ocupadas = new Set(catedras.map((cat) => claveCatedra(cat.anio ?? cat.curso, cat.numDivision ?? cat.division, cat.materia)));
  const tipoPorClave = new Map(materiasCurso.map((item) => [claveCatedra(item.anio, item.division, item.materia), item.tipo]));
  const conTipo = catedras.map((cat) => ({ ...cat, tipo: cat.tipo ?? tipoPorClave.get(claveCatedra(cat.anio ?? cat.curso, cat.numDivision ?? cat.division, cat.materia)) ?? null }));
  const faltantes = materiasCurso
    .filter((item) => !ocupadas.has(claveCatedra(item.anio, item.division, item.materia)))
    .map((item) => ({
      id: `mc-${item.id}`,
      anio: item.anio,
      numDivision: item.division,
      materia: item.materia,
      profesor: null,
      turno: turnos.get(`${item.anio}-${item.division}`) ?? null,
      grupoTaller: null,
      tipo: item.tipo,
      orden: item.orden ?? 0,
      desdeMateriasCurso: true
    }));
  const ordenPlan = new Map(materiasCurso.map((item) => [claveCatedra(item.anio, item.division, item.materia), item.orden ?? 0]));
  return [...conTipo, ...faltantes].sort((a, b) =>
    Number(numero(a.anio)) - Number(numero(b.anio)) ||
    Number(numero(a.numDivision)) - Number(numero(b.numDivision)) ||
    (ordenPlan.get(claveCatedra(a.anio, a.numDivision, a.materia)) ?? 999) - (ordenPlan.get(claveCatedra(b.anio, b.numDivision, b.materia)) ?? 999) ||
    String(a.materia).localeCompare(String(b.materia), "es")
  );
}
