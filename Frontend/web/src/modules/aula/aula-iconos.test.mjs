import assert from "node:assert/strict";
import test from "node:test";
import { ICONOS_AULA } from "../../../../../Shared/src/aula-encabezado.mjs";
import { tieneDibujo } from "./aula-iconos.js";

test("cada ícono que acepta el servidor tiene su dibujo en la web", () => {
  assert.ok(ICONOS_AULA.length >= 30);
  for (const { id } of ICONOS_AULA) assert.ok(tieneDibujo(id), `falta el dibujo de ${id}`);
});
