/* Aula Prece (piloto): solo la usan las cuentas habilitadas.

   AULA_PILOTO_EMAILS=correo1,correo2 (por defecto, pgareis@abc.gob.ar). El resto
   de los usuarios no ve el menu ni puede llamar a /api/v1/aula/*. */

import { errorHttp } from "../../utils/api-error.mjs";

const POR_DEFECTO = "pgareis@abc.gob.ar";

export function emailsPiloto() {
  const crudo = process.env.AULA_PILOTO_EMAILS ?? POR_DEFECTO;
  return new Set(crudo.split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
}

export function tieneAulaPiloto(user) {
  const email = String(user?.email ?? "").trim().toLowerCase();
  return Boolean(email) && emailsPiloto().has(email);
}

/* Funciones en prueba que la interfaz puede mostrar a este usuario. */
export function funcionesPilotoDe(user) {
  return tieneAulaPiloto(user) ? ["aula"] : [];
}

/* Middleware: corta con 403 a quien no esta en el piloto. */
export function requiereAulaPiloto(context) {
  if (!tieneAulaPiloto(context.user)) {
    throw errorHttp(403, "FORBIDDEN", "Aula Prece está en prueba y no está habilitada para tu cuenta.");
  }
}
