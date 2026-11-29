import assert from "node:assert/strict";
import test from "node:test";
import { sugerenciasDeMaterias } from "./materias-sugeridas.js";

test("sugiere las materias de la grilla y del plan, sin repetir", () => {
  const lista = sugerenciasDeMaterias([{ materia: "Laboratorio de Programación" }, { materia: "Matemática" }, { materia: "" }]);
  assert.ok(lista.includes("Laboratorio de Programación"), "la de la grilla, como se escribio");
  assert.ok(!lista.includes("LABORATORIO DE PROGRAMACIÓN"), "no se repite la del plan");
  assert.ok(lista.includes("Matemática"));
  assert.ok(!lista.includes("MATEMÁTICA"));
  for (const taller of ["LENGUAJES TECNOLÓGICOS 1", "PROCEDIMIENTOS TÉCNICOS 2", "SISTEMAS TECNOLÓGICOS 3"]) assert.ok(lista.includes(taller), taller);
});
