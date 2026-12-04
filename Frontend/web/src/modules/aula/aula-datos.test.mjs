import assert from "node:assert/strict";
import test from "node:test";
import { codigoMateria, fechaCorta, formatoNota, iniciales, localAIso, nombreAlumno, problemaDePregunta, promedioColumna, seccionValida, tonoNota, valoracionDe } from "./aula-datos.js";

test("códigos, iniciales y nombres", () => {
  assert.equal(codigoMateria("Matemática"), "MAT");
  assert.equal(codigoMateria("Laboratorio de Programación"), "LAB");
  assert.equal(iniciales("Laura Medina"), "LM");
  assert.equal(iniciales("pgareis@abc.gob.ar"), "P");
  assert.equal(nombreAlumno({ apellido: "Acosta", nombre: "Martina" }), "ACOSTA, Martina");
  assert.equal(seccionValida("trabajos"), "trabajos");
  assert.equal(seccionValida("otra"), "muro");
});

test("notas: TEA desde 7, formato con coma y tono del casillero", () => {
  assert.equal(valoracionDe(7), "TEA");
  assert.equal(valoracionDe(6.9), "TEP");
  assert.equal(valoracionDe(null), null);
  assert.equal(formatoNota(6.6), "6,6");
  assert.equal(formatoNota(9), "9");
  assert.equal(formatoNota(null), "—");
  assert.equal(tonoNota({ estado: "corregido", nota: 8 }), "ok");
  assert.equal(tonoNota({ estado: "corregido", nota: 5 }), "aviso");
  assert.equal(tonoNota({ estado: "sin_entregar", nota: null }), "alerta");
  assert.equal(tonoNota(null), "vacio");
});

test("fechas en hora de Argentina", () => {
  assert.equal(fechaCorta("2026-12-10T23:59:00-03:00"), "jue 10/12 · 23:59");
  assert.equal(fechaCorta("2026-12-14T08:00:00-03:00", { conHora: false }), "lun 14/12");
  assert.equal(localAIso("2026-12-10T23:59"), "2026-12-10T23:59:00-03:00");
  assert.equal(localAIso(""), null);
});

test("promedio de columna y validación de preguntas", () => {
  const filas = [{ notas: { "trabajo-1": { estado: "corregido", nota: 8 } } }, { notas: { "trabajo-1": { estado: "sin_entregar", nota: null } } }, { notas: { "trabajo-1": null } }];
  assert.equal(promedioColumna(filas, "trabajo-1"), 4.5);
  assert.equal(promedioColumna(filas, "trabajo-2"), null);
  assert.equal(problemaDePregunta({ tipo: "opcion", enunciado: "¿?", opciones: [{ texto: "a" }, { texto: "b" }] }), "Marcá cuál es la correcta.");
  assert.equal(problemaDePregunta({ tipo: "vf", enunciado: "Sí" }), null);
});
