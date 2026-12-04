/* Repositorio activo de Aula Prece.
   - DB_CLIENT=sqlserver (produccion): tablas relacionales aula_* en SQL Server.
   - Sin SQL Server (pruebas y desarrollo): en memoria.

   Las fechas salen siempre como texto ISO: un objeto Date se pierde al recortar
   la respuesta por alcance y, como texto, ordena bien con localeCompare. */

import { appConfig } from "../../config/app.config.mjs";
import repositorioMemoria from "./aula.repository.memoria.mjs";

let motor = repositorioMemoria;

if (appConfig.database.client === "sqlserver") {
  ({ default: motor } = await import("./aula.repository.sqlserver.mjs"));
}

export function conFechasIso(registro) {
  if (!registro || typeof registro !== "object") return registro;
  return Object.fromEntries(Object.entries(registro).map(([campo, valor]) => [campo, valor instanceof Date ? valor.toISOString() : valor]));
}

const repositorio = {
  get motor() {
    return motor.motor;
  },
  preparar: (...args) => motor.preparar?.(...args),
  estado: (...args) => motor.estado(...args),
  vaciar: (...args) => motor.vaciar?.(...args),
  crear: async (...args) => conFechasIso(await motor.crear(...args)),
  buscar: async (...args) => conFechasIso(await motor.buscar(...args)),
  actualizar: async (...args) => conFechasIso(await motor.actualizar(...args)),
  borrar: (...args) => motor.borrar(...args),
  listar: async (...args) => (await motor.listar(...args)).map(conFechasIso)
};

export default repositorio;
