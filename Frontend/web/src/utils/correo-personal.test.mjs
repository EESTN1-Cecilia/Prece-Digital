import assert from "node:assert/strict";
import test from "node:test";
import { errorCorreoPersonal } from "./correo-personal.js";

test("el formulario avisa si el correo no es real ni institucional", () => {
  assert.equal(errorCorreoPersonal("ana@gmail.com"), "");
  assert.equal(errorCorreoPersonal("ale@precedigital.com"), "");
  assert.equal(errorCorreoPersonal("admin@prece.digital"), "");
  assert.match(errorCorreoPersonal("asd@jijo.jijo"), /correo real/);
  assert.match(errorCorreoPersonal("juan@hotmial.com"), /juan@hotmail\.com/);
  assert.equal(errorCorreoPersonal(""), "El correo es obligatorio.");
});

test("una cuenta vieja puede conservar su correo aunque no cumpla la regla", () => {
  assert.equal(errorCorreoPersonal("asd@jijo.jijo", "asd@jijo.jijo"), "");
  assert.match(errorCorreoPersonal("otro@jijo.jijo", "asd@jijo.jijo"), /correo real/);
});
