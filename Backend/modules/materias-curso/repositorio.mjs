/* Repositorio activo de materias por curso.
   - DB_CLIENT=sqlserver (produccion): tablas relacionales materias / materias_curso
     / anios_divisiones. Nada se guarda en JSON (ps_*) ni en memoria.
   - Sin SQL Server (pruebas y desarrollo): un repositorio en memoria. */

import { appConfig } from "../../config/app.config.mjs";
import repositorioMemoria from "./materias-curso.repository.memoria.mjs";

let repositorio = repositorioMemoria;

if (appConfig.database.client === "sqlserver") {
  ({ default: repositorio } = await import("./materias-curso.repository.sqlserver.mjs"));
}

export default repositorio;
