import test from "node:test";
import assert from "node:assert/strict";

import { calcularMetricas, estadoCuatrimestre } from "./planilla-estructura.js";

test("aprobacion por cuatrimestre: TEA o 7 o mas aprueba; el resto desaprueba", () => {
  assert.equal(estadoCuatrimestre("TEA", ""), "aprobado");
  assert.equal(estadoCuatrimestre("", "7"), "aprobado");
  assert.equal(estadoCuatrimestre("", "10"), "aprobado");
  assert.equal(estadoCuatrimestre("", "6,99"), "desaprobado");
  assert.equal(estadoCuatrimestre("TEP", ""), "desaprobado");
  assert.equal(estadoCuatrimestre("TED", ""), "desaprobado");
  assert.equal(estadoCuatrimestre("TEP", "4"), "desaprobado");
  assert.equal(estadoCuatrimestre("TEA", "5"), "aprobado");
  assert.equal(estadoCuatrimestre("", ""), "sin_calificar");
});

test("metricas separadas por cuatrimestre", () => {
  const m = calcularMetricas([
    { v1: "TEA", c1: "8", v2: "TEP", c2: "5" },
    { v1: "TEP", c1: "4", v2: "", c2: "7" },
    { v1: "", c1: "", v2: "", c2: "" }
  ]);
  assert.equal(m.total, 3);
  assert.deepEqual([m.c1.aprobados, m.c1.desaprobados, m.c1.sinCalificar, m.c1.promedio], [1, 1, 1, "6"]);
  assert.deepEqual([m.c2.aprobados, m.c2.desaprobados, m.c2.sinCalificar, m.c2.promedio], [1, 1, 1, "6"]);
});

test("estructura nueva: 3 parciales, inasistencias antes de la nota e intensificacion del 1er cuatrimestre", async () => {
  const { COLUMNAS, valoresFila, promedioParciales } = await import("./planilla-estructura.js");
  assert.deepEqual(COLUMNAS.map((c) => c.id), ["num", "alumno", "parc1", "val1", "inas1", "calif1", "parc2", "val2", "inas2", "calif2", "int1", "dic", "feb", "final"]);
  const fila = valoresFila({ num: 1, apellido: "PEREZ", nombre: "Ana", p1: "6", p2: "7", p5: "8", v1: "TEA", f1: 2, c1: "7", p3: "4", p4: "", p6: "5", v2: "TEP", f2: 0, c2: "4.5", i1: "6", dic: "", feb: "", final: "" });
  assert.deepEqual(fila.slice(2, 13), ["6 - 7 - 8", "TEA", 2, 7, "4 - 5", "TEP", 0, 4.5, 6, "-", "-"]);
  assert.equal(promedioParciales("6", "7", "8"), "7");
  assert.equal(promedioParciales("6", "", "7"), "6.5");
  assert.equal(promedioParciales("", "", ""), "");
});

test("la valoración preliminar sigue a la nota: 7 a 10 TEA, 6 o menos TEP, 1 o ausente TED", async () => {
  const { valoracionDeNota } = await import("./planilla-estructura.js");
  assert.equal(valoracionDeNota("7"), "TEA");
  assert.equal(valoracionDeNota("10"), "TEA");
  assert.equal(valoracionDeNota("6"), "TEP");
  assert.equal(valoracionDeNota("4.5"), "TEP");
  assert.equal(valoracionDeNota("2"), "TEP");
  assert.equal(valoracionDeNota("1"), "TED");
  assert.equal(valoracionDeNota("Ausente"), "TED");
  assert.equal(valoracionDeNota(""), "");
});
