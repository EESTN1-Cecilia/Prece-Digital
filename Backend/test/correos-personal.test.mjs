/* Las cuentas del personal usan correos reales (Gmail, Hotmail...) o institucionales
   (@prece.digital, @precedigital.com, @abc.gob.ar). Uno inventado se rechaza. */

import assert from "node:assert/strict";
import test from "node:test";
import { revisarCorreo, MENSAJE_CORREO_NO_PERMITIDO } from "../../Shared/src/validators/correos.mjs";
import { revisarCorreoPersonal } from "../utils/correos.mjs";

test("se aceptan proveedores reales y dominios institucionales", () => {
  for (const email of ["Ana.Perez@Gmail.com", "x@hotmail.com.ar", "y@outlook.com", "z@yahoo.com.ar", "w@icloud.com", "ale@precedigital.com", "admin@prece.digital", "pgareis@abc.gob.ar"]) {
    assert.equal(revisarCorreo(email).ok, true, email);
  }
  assert.equal(revisarCorreo(" Ana.Perez@Gmail.com ").email, "ana.perez@gmail.com");
});

test("un correo inventado o mal escrito se rechaza", () => {
  assert.equal(revisarCorreo("asd@jijo.jijo").ok, false);
  assert.equal(revisarCorreo("asd@jijo.jijo").mensaje, MENSAJE_CORREO_NO_PERMITIDO);
  assert.equal(revisarCorreo("sin-arroba").ok, false);
  const tipeo = revisarCorreo("juan@gmial.com");
  assert.equal(tipeo.ok, false);
  assert.equal(tipeo.sugerencia, "juan@gmail.com");
});

test("los dominios de prueba solo valen fuera de produccion", () => {
  assert.equal(revisarCorreo("docente@prece.local").ok, false);
  assert.equal(revisarCorreo("docente@prece.local", { permitirPrueba: true }).ok, true);
  const anterior = process.env.APP_ENV;
  try {
    process.env.APP_ENV = "production";
    assert.equal(revisarCorreoPersonal("docente@prece.local").ok, false);
    process.env.CORREO_DOMINIOS_EXTRA = "eestn1.com";
    assert.equal(revisarCorreoPersonal("profe@eestn1.com").ok, true, "dominio extra configurable");
  } finally {
    if (anterior === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = anterior;
    delete process.env.CORREO_DOMINIOS_EXTRA;
  }
});
