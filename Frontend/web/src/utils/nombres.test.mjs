import assert from "node:assert/strict";
import test from "node:test";
import { apellidoYNombre } from "./nombres.js";

test("los nombres salen como APELLIDO, Nombre", () => {
  assert.equal(apellidoYNombre("gav", "seba"), "GAV, Seba");
  assert.equal(apellidoYNombre("Caria", "alejandra lujan"), "CARIA, Alejandra Lujan");
  assert.equal(apellidoYNombre("", "Pablo"), "Pablo");
  assert.equal(apellidoYNombre("Gareis", ""), "GAREIS");
});
