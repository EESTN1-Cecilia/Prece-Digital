/* Eliminar una cuenta del personal la anota como baja pendiente para que la
   sincronizacion la desactive en SQL Server (si no, reaparece al reiniciar). */

import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { getStore, resetStore } from "../database/memory-store.mjs";
import { userRepository } from "../database/repositories/user.repository.mjs";
import { usersService } from "../modules/auth/users.service.mjs";

beforeEach(() => resetStore());

test("eliminar personal deja la baja anotada con su correo", () => {
  const actor = userRepository.create({ email: "director@prece.local", passwordHash: "x", assignments: [{ role: "director", schoolId: "esc-1" }] });
  const borrar = userRepository.create({ email: "seba@prece.digital", passwordHash: "x", assignments: [{ role: "secretario", schoolId: "esc-1" }] });
  usersService.remove(actor, borrar.id);
  assert.equal(userRepository.findById(borrar.id, { includeInactive: true }), null);
  assert.deepEqual(getStore().personalBajas.map((b) => b.email), ["seba@prece.digital"]);
});

test("las cuentas de alumno no se anotan como baja del personal", () => {
  const actor = userRepository.create({ email: "director@prece.local", passwordHash: "x", assignments: [{ role: "director", schoolId: "esc-1" }] });
  const alumno = userRepository.create({ username: "ana.gomez", studentId: "alu-2", passwordHash: "x", assignments: [{ role: "alumno" }] });
  usersService.remove(actor, alumno.id);
  assert.equal((getStore().personalBajas ?? []).length, 0);
});
