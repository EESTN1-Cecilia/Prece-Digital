import assert from "node:assert/strict";
import test from "node:test";
import { cicloQueTermina, destinoSugerido, destinosPara, tecnicaturasDestino, textoResultado, tieneTecnicatura, PROGRAMACION } from "./pase-anio-datos.js";

test("el destino es siempre una división del año siguiente", () => {
  assert.deepEqual(destinosPara(1).map((c) => c.clave), ["2°1", "2°2", "2°3", "2°4", "2°6"]);
  assert.deepEqual(destinosPara(7), []);
});

test("desde 3.° se elige tecnicatura; en 1.°, 2.° y 7.° no", () => {
  assert.equal(tieneTecnicatura(1), false);
  assert.equal(tieneTecnicatura(2), false);
  assert.equal(tieneTecnicatura(3), true);
  assert.equal(tieneTecnicatura(6), true);
  assert.equal(tieneTecnicatura(7), false);
  assert.equal(tecnicaturasDestino(3).length, 2);
});

test("sugiere la misma división, o una de la misma tecnicatura", () => {
  assert.equal(destinoSugerido(1, "2").clave, "2°2");
  assert.equal(destinoSugerido(3, "6").clave, "4°1");
  assert.equal(destinoSugerido(6, "4", PROGRAMACION).clave, "7°2");
});

test("hasta febrero el ciclo que termina es el del año anterior", () => {
  assert.equal(cicloQueTermina(new Date(2026, 10, 30)), 2026);
  assert.equal(cicloQueTermina(new Date(2027, 1, 10)), 2026);
});

test("arma el texto del resultado", () => {
  assert.equal(textoResultado({ tipo: "pase", exitosos: 2, fallidos: 0, destino: { curso: 2, division: "2", tecnicatura: null } }), "2 alumnos pasaron a 2° 2.");
  assert.equal(textoResultado({ tipo: "egreso", exitosos: 1, fallidos: 1, destino: null }), "1 alumno pasó a Egresados. 1 alumno no se pudo pasar.");
});
