import assert from "node:assert/strict";
import test from "node:test";
import { anillosDelAnio, semanaDelAnio, talleresDelAnio, tallerCorto } from "./jefatura-talleres-cursos.js";
import { CURSOS_ESCUELA } from "../../utils/cursos-escuela.js";

const divisiones = CURSOS_ESCUELA.map((curso) => ({ anio: curso.anio, division: curso.division, turno: curso.turno, orientacion: curso.tecnicatura }));

test("cada taller del año tiene su color", () => {
  const talleres = talleresDelAnio(4);
  assert.ok(talleres.length >= 4);
  assert.equal(new Set(talleres.map((item) => item.color)).size, talleres.length);
});

test("anillos: sesiones por taller de cada curso y el grupo que falta", () => {
  const anillos = anillosDelAnio(4, divisiones);
  assert.deepEqual(anillos.cursos.map((curso) => curso.etiqueta), ["4° 1", "4° 2", "4° 3", "4° 4"]);
  const cuartoTres = anillos.cursos.find((curso) => curso.etiqueta === "4° 3");
  assert.equal(cuartoTres.total, cuartoTres.talleres.reduce((suma, item) => suma + item.sesiones, 0));
  const programacion = cuartoTres.talleres.find((item) => item.taller === "Laboratorio de Programación");
  /* La planilla del 10-11-26 ya trae Laboratorio de Programación de 4.7 (viernes). */
  assert.deepEqual(programacion.faltan, []);
  assert.equal(programacion.sesiones, 2);
});

test("semana: los bloques de cada curso por día, con grupo y horario", () => {
  const semana = semanaDelAnio(4, divisiones);
  const cuartoUno = semana.cursos.find((curso) => curso.etiqueta === "4° 1");
  assert.equal(cuartoUno.dias.length, 5);
  const bloques = cuartoUno.dias.flatMap((dia) => dia.bloques);
  assert.ok(bloques.length > 0);
  assert.ok(bloques.every((bloque) => ["4.1", "4.3"].includes(bloque.grupo) && bloque.horario));
});

test("acorta los nombres de laboratorio", () => {
  assert.equal(tallerCorto("Laboratorio de Hardware"), "Hardware");
  assert.equal(tallerCorto("Laboratorio de Sistemas Operativos"), "Sist. Operativos");
});
