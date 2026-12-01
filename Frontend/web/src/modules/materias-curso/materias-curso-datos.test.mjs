import assert from "node:assert/strict";
import test from "node:test";
import { unirConMateriasDelCurso } from "./materias-curso-datos.js";

test("las materias del curso sin docente aparecen como sin asignar, sin repetir las que ya tienen", () => {
  const catedras = [{ id: "c1", anio: 1, numDivision: "1", materia: "Educación Artística", profesor: { nombre: "Pablo" } }];
  const materias = [
    { id: "1", anio: 1, division: "1", materia: "CIENCIAS NATURALES", tipo: "aula", orden: 1 },
    { id: "2", anio: 1, division: "1", materia: "EDUCACIÓN ARTÍSTICA", tipo: "aula", orden: 3 },
    { id: "3", anio: 1, division: "1", materia: "LENGUAJES TECNOLÓGICOS 1", tipo: "taller", orden: 9 }
  ];
  const filas = unirConMateriasDelCurso(catedras, materias, new Map([["1-1", "Mañana"]]));
  assert.deepEqual(filas.map((f) => f.materia), ["CIENCIAS NATURALES", "Educación Artística", "LENGUAJES TECNOLÓGICOS 1"]);
  assert.equal(filas[0].profesor, null);
  assert.equal(filas[0].turno, "Mañana");
  assert.equal(filas[1].id, "c1");
  assert.equal(filas[2].tipo, "taller");
});
