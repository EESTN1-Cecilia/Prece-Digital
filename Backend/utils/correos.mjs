/* Regla de correos reales para las cuentas del personal (ver Shared/src/validators/correos.mjs).
   Fuera de produccion tambien se aceptan dominios de prueba (.local, .test) para
   que funcionen los datos de desarrollo y las pruebas automaticas. */

import { revisarCorreo } from "../../Shared/src/validators/correos.mjs";

export function revisarCorreoPersonal(valor) {
  const entorno = process.env.APP_ENV ?? "development";
  return revisarCorreo(valor, {
    permitirPrueba: entorno !== "production",
    extras: String(process.env.CORREO_DOMINIOS_EXTRA ?? "").split(",")
  });
}
