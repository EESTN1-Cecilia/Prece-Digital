import assert from "node:assert/strict";
import test from "node:test";
import { estadoBoletinAlumno, estadoCalificacionMateria } from "./use-resumen-cursos.js";

const resumenes = new Map([
  [
    "1-1",
    {
      alumnos: 3,
      conNotas: ["a", "b"],
      materias: { MATEMATICAS: 2 },
      materiasAlumnos: { MATEMATICAS: { con: ["a", "b"], completas: ["a"] }, INGLES: { con: ["a", "b", "c"], completas: ["a", "b", "c"] } },
      estadoAlumnos: { a: "completo", b: "parcial", c: "sin_notas" }
    }
  ]
]);

test("el boletin de cada alumno: asentadas, pendiente o sin registro", () => {
  assert.equal(estadoBoletinAlumno(resumenes, { id: "a", curso: "1°", division: "1" }), "asentadas");
  assert.equal(estadoBoletinAlumno(resumenes, { id: "b", curso: 1, division: "1" }), "pendiente");
  assert.equal(estadoBoletinAlumno(resumenes, { id: "c", curso: 1, division: "1" }), "sin_registro");
  assert.equal(estadoBoletinAlumno(resumenes, { id: "x", curso: 2, division: "1" }), null, "sin resumen todavia");
});

test("una catedra esta asentada solo si todos sus alumnos tienen la materia completa", () => {
  assert.equal(estadoCalificacionMateria(resumenes, 1, 1, ["INGLES"]), "asentadas");
  assert.equal(estadoCalificacionMateria(resumenes, 1, 1, ["MATEMATICAS"]), "pendiente");
  assert.equal(estadoCalificacionMateria(resumenes, 1, 1, ["HISTORIA"]), "sin_registro");
});

test("en un grupo de taller se cuenta solo a los alumnos del grupo", () => {
  assert.equal(estadoCalificacionMateria(resumenes, 1, 1, ["MATEMATICAS"], ["a"]), "asentadas");
  assert.equal(estadoCalificacionMateria(resumenes, 1, 1, ["MATEMATICAS"], ["c"]), "sin_registro");
});
