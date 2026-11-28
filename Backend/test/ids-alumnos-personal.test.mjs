/* Las cuentas de alumno y las del personal no comparten numeros de id: el personal
   usa usr_<id de la fila en SQL Server> y antes una cuenta de alumno podia ocupar ese
   numero (el alta del personal quedaba a medias con id "__renumerando_<n>" y, al
   reiniciar, la cuenta del alumno se pisaba). */

import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { getStore, resetStore } from "../database/memory-store.mjs";
import { userRepository } from "../database/repositories/user.repository.mjs";
import { liberarIdDePersonal } from "../database/personal-sqlserver.mjs";

beforeEach(() => resetStore());

test("las cuentas nuevas de alumno usan el prefijo cta_ y no usr_", () => {
  const cuenta = userRepository.create({ username: "juan.perez", studentId: "alu-1", passwordHash: "x", assignments: [{ role: "alumno" }] });
  assert.match(cuenta.id, /^cta_\d+$/);
  const personal = userRepository.create({ email: "p@prece.local", passwordHash: "x", assignments: [{ role: "preceptor" }] });
  assert.match(personal.id, /^usr_\d+$/);
});

test("si una cuenta vieja de alumno ocupa el id del personal, se mueve con sus referencias", () => {
  const store = getStore();
  userRepository.create({ id: "usr_7", username: "ana.gomez", studentId: "alu-2", passwordHash: "x", assignments: [{ role: "alumno" }] });
  store.refreshTokens.set("tok-1", { id: "tok-1", userId: "usr_7" });

  const nuevo = liberarIdDePersonal(store, "usr_7");
  assert.match(nuevo, /^cta_\d+$/);
  assert.ok(!store.users.has("usr_7"), "el id queda libre para el personal");
  assert.equal(store.users.get(nuevo).studentId, "alu-2", "la cuenta del alumno no se pierde");
  assert.equal(store.refreshTokens.get("tok-1").userId, nuevo, "su sesion sigue apuntando a su cuenta");
});

test("si el id lo ocupa otra cuenta del personal no se toca", () => {
  const store = getStore();
  userRepository.create({ id: "usr_8", email: "d@prece.local", passwordHash: "x", assignments: [{ role: "director" }] });
  assert.equal(liberarIdDePersonal(store, "usr_8"), null);
  assert.equal(store.users.get("usr_8").email, "d@prece.local");
});
