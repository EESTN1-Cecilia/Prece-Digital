import assert from "node:assert/strict";
import test from "node:test";
import { alumnosDelGrupo, grupoDeCatedra, normalizarGrupo } from "./grupo-taller.js";

const alumnos = [
  { id: "a", grupoTaller: "4.5" },
  { id: "b", grupoTaller: "Grupo 4,6" },
  { id: "c", grupoTaller: null },
  { id: "d", grupoTaller: " 4.5 " }
];

test("el codigo de grupo se compara sin importar formato", () => {
  assert.equal(normalizarGrupo("Grupo 4,5"), "4.5");
  assert.equal(normalizarGrupo(" 4.5 "), "4.5");
  assert.equal(normalizarGrupo(null), "");
});

test("una catedra de taller solo lista a los alumnos de su grupo", () => {
  assert.deepEqual(alumnosDelGrupo(alumnos, "4.5").map((a) => a.id), ["a", "d"]);
  assert.deepEqual(alumnosDelGrupo(alumnos, "Grupo 4.6").map((a) => a.id), ["b"]);
});

test("una materia sin grupo de taller lista toda la division", () => {
  assert.equal(alumnosDelGrupo(alumnos, null).length, 4);
  assert.equal(alumnosDelGrupo(alumnos, "").length, 4);
});

test('"-" y similares significan sin grupo: la planilla lista toda la division', () => {
  for (const valor of ["-", "—", " - ", "Sin grupo", "ninguno"]) {
    assert.equal(grupoDeCatedra(valor), "", valor);
    assert.equal(alumnosDelGrupo(alumnos, valor).length, 4, valor);
  }
  assert.equal(grupoDeCatedra(" 4.5 "), "4.5");
});
