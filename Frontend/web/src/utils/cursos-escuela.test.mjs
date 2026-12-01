import assert from "node:assert/strict";
import test from "node:test";
import { divisionesDeAnio, esMateriaDeTaller } from "./cursos-escuela.js";
import { gruposDeDivision } from "../modules/jefatura/talleres-cronograma.js";

test("distingue materias de taller y de aula", () => {
  assert.equal(esMateriaDeTaller(1, "LENGUAJES TECNOLÓGICOS 1"), true);
  assert.equal(esMateriaDeTaller(1, "EDUCACIÓN ARTÍSTICA"), false);
  assert.equal(esMateriaDeTaller(4, "LABORATORIO DE SISTEMAS OPERATIVOS"), true);
  assert.equal(esMateriaDeTaller(4, "MATEMÁTICA CICLO SUPERIOR"), false);
  assert.equal(esMateriaDeTaller(7, "PRÁCTICAS PROFESIONALIZANTES DEL SECTOR INFORMÁTICA"), true);
  assert.equal(esMateriaDeTaller(7, "BASES DE DATOS"), false);
});

test("los grupos de un curso son los que arma Jefatura", () => {
  const divisiones = (anio) => divisionesDeAnio(anio).map((c) => c.division);
  assert.deepEqual(gruposDeDivision(4, "3", divisiones(4)), ["4.5", "4.7"]);
  assert.deepEqual(gruposDeDivision(1, "1", divisiones(1)), ["1.1", "1.3"]);
  assert.deepEqual(gruposDeDivision(7, "3", divisiones(7)), ["7.6", "7.8"]);
});
