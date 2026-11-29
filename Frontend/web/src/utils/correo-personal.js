/* Aviso en los formularios: el correo de una cuenta del personal tiene que ser
   real o institucional. La decision final la toma el servidor con la misma regla. */
export { MENSAJE_CORREO_NO_PERMITIDO } from "../../../../Shared/src/validators/correos.mjs";
import { revisarCorreo } from "../../../../Shared/src/validators/correos.mjs";

/* En la PC de desarrollo (localhost) tambien se aceptan los correos de prueba (.local). */
function enDesarrollo() {
  /* Sin navegador (pruebas automaticas) tambien cuenta como desarrollo. */
  if (typeof window === "undefined" || !window.location) return true;
  return ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

/* Devuelve el mensaje de error, o "" si el correo sirve. `actual`: el correo que ya
   tenia la cuenta (se puede conservar aunque no cumpla la regla). */
export function errorCorreoPersonal(valor, actual = "") {
  const email = String(valor ?? "").trim().toLowerCase();
  if (!email) return "El correo es obligatorio.";
  if (actual && email === String(actual).trim().toLowerCase()) return "";
  const revision = revisarCorreo(email, { permitirPrueba: enDesarrollo() });
  return revision.ok ? "" : revision.mensaje;
}
