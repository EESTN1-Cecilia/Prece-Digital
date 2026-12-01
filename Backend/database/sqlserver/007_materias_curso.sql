/* Materias por curso (relacional): materias ──< materias_curso >── anios_divisiones.
   La API la crea sola al arrancar si no existe; este script sirve para crearla a
   mano o revisarla. Idempotente: se puede correr mas de una vez.

   sqlcmd -S SERVIDOR -d prece_digital -U sa -P ... -I -b -i Backend/database/sqlserver/007_materias_curso.sql */

SET XACT_ABORT ON;

IF OBJECT_ID(N'dbo.materias_curso', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.materias_curso (
    id                INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_materias_curso PRIMARY KEY,
    escuela_id        INT NOT NULL,
    anio_division_id  INT NOT NULL,
    materia_id        INT NOT NULL,
    tipo              NVARCHAR(10) NOT NULL CONSTRAINT ck_materias_curso_tipo CHECK (tipo IN (N'aula', N'taller')),
    area              NVARCHAR(60) NULL,
    orden             INT NOT NULL CONSTRAINT df_materias_curso_orden DEFAULT 0,
    horas_semanales   INT NULL,
    activo            BIT NOT NULL CONSTRAINT df_materias_curso_activo DEFAULT 1,
    creado_por        INT NULL,
    actualizado_por   INT NULL,
    creado_en         DATETIME2 NOT NULL CONSTRAINT df_materias_curso_creado DEFAULT SYSUTCDATETIME(),
    actualizado_en    DATETIME2 NOT NULL CONSTRAINT df_materias_curso_actualizado DEFAULT SYSUTCDATETIME()
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ux_materias_curso_activa' AND object_id = OBJECT_ID(N'dbo.materias_curso'))
  CREATE UNIQUE INDEX ux_materias_curso_activa ON dbo.materias_curso (anio_division_id, materia_id) WHERE activo = 1;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fk_materias_curso_division')
  ALTER TABLE dbo.materias_curso ADD CONSTRAINT fk_materias_curso_division FOREIGN KEY (anio_division_id) REFERENCES dbo.anios_divisiones(id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fk_materias_curso_materia')
  ALTER TABLE dbo.materias_curso ADD CONSTRAINT fk_materias_curso_materia FOREIGN KEY (materia_id) REFERENCES dbo.materias(id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fk_materias_curso_escuela')
  ALTER TABLE dbo.materias_curso ADD CONSTRAINT fk_materias_curso_escuela FOREIGN KEY (escuela_id) REFERENCES dbo.escuelas(id);

/* Permisos del usuario de la API (ajustar el nombre si es otro): leer los cursos,
   dar de alta materias nuevas y administrar materias_curso. REFERENCES permite que
   la API cree las claves foraneas si es ella la que crea la tabla. */
IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'PreceDigital')
BEGIN
  GRANT SELECT, INSERT, UPDATE ON dbo.materias_curso TO [PreceDigital];
  GRANT SELECT, INSERT ON dbo.materias TO [PreceDigital];
  GRANT SELECT, REFERENCES ON dbo.anios_divisiones TO [PreceDigital];
  GRANT REFERENCES ON dbo.materias TO [PreceDigital];
  GRANT REFERENCES ON dbo.escuelas TO [PreceDigital];
END;
