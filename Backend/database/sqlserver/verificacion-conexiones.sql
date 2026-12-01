/* Verificacion de que el personal, las asignaciones y las materias estan en las
   tablas relacionales y conectadas entre si (solo lectura: no cambia nada).

   Uso en el servidor:
     docker exec -i precedigital-db bash -c 'S=/opt/mssql-tools18/bin/sqlcmd; X=-C; [ -x $S ] || { S=/opt/mssql-tools/bin/sqlcmd; X=; }; $S -S localhost -U sa -P "$MSSQL_SA_PASSWORD" $X -d prece_digital -W' < verificacion-conexiones.sql */

SET NOCOUNT ON;

PRINT '=== 1. Tablas relacionales y cantidad de filas ===';
SELECT t.name AS tabla, SUM(p.rows) AS filas
  FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
 WHERE t.name IN (N'escuelas', N'ciclos_lectivos', N'anios_divisiones', N'usuarios', N'usuario_roles', N'roles', N'docentes',
                  N'materias', N'materias_curso', N'grupos_taller', N'asignaciones_docentes', N'asignaciones_docentes_horarios',
                  N'asignaciones_preceptores')
 GROUP BY t.name ORDER BY t.name;

PRINT '=== 2. Tablas que faltan (deberia salir vacio) ===';
SELECT v.nombre AS falta
  FROM (VALUES (N'usuarios'), (N'usuario_roles'), (N'docentes'), (N'materias'), (N'materias_curso'), (N'anios_divisiones'),
               (N'asignaciones_docentes'), (N'asignaciones_preceptores'), (N'grupos_taller')) v(nombre)
 WHERE OBJECT_ID(N'dbo.' + v.nombre, N'U') IS NULL;

PRINT '=== 3. Claves foraneas (cada tabla conectada con cual) ===';
SELECT OBJECT_NAME(fk.parent_object_id) AS tabla, OBJECT_NAME(fk.referenced_object_id) AS referencia_a, fk.name AS clave
  FROM sys.foreign_keys fk
 WHERE OBJECT_NAME(fk.parent_object_id) IN (N'usuario_roles', N'docentes', N'asignaciones_docentes', N'asignaciones_docentes_horarios',
                                            N'asignaciones_preceptores', N'materias_curso', N'grupos_taller')
 ORDER BY tabla, referencia_a;

PRINT '=== 4. Ciclo lectivo activo ===';
SELECT id, anio, activo FROM ciclos_lectivos WHERE activo = 1;

PRINT '=== 5. Personal activo y sus roles ===';
SELECT u.id, u.apellido, u.nombre, u.email, STRING_AGG(r.codigo, N', ') AS roles
  FROM usuarios u
  JOIN usuario_roles ur ON ur.usuario_id = u.id AND ur.activo = 1
  JOIN roles r ON r.id = ur.rol_id
 WHERE u.activo = 1 AND u.estudiante_id IS NULL
 GROUP BY u.id, u.apellido, u.nombre, u.email
 ORDER BY u.apellido;

PRINT '=== 6. Preceptores y sus cursos (asignaciones_preceptores) ===';
IF OBJECT_ID(N'dbo.asignaciones_preceptores', N'U') IS NOT NULL
  SELECT u.apellido, u.nombre, u.email, CONCAT(ad.anio_curso, N'° ', ad.division) AS curso, ad.turno_aula AS turno, ap.activo, ap.creado_en
    FROM asignaciones_preceptores ap
    JOIN usuarios u ON u.id = ap.usuario_id
    JOIN anios_divisiones ad ON ad.id = ap.anio_division_id
   ORDER BY ap.activo DESC, ad.anio_curso, ad.division;

PRINT '=== 7. Docentes y sus catedras (asignaciones_docentes) ===';
SELECT u.apellido, u.nombre, m.nombre AS materia, CONCAT(ad.anio_curso, N'° ', ad.division) AS curso, g.nombre AS grupo_taller,
       a.situacion_revista, a.horas_catedra
  FROM asignaciones_docentes a
  JOIN usuarios u ON u.id = a.docente_id
  JOIN materias m ON m.id = a.materia_id
  LEFT JOIN anios_divisiones ad ON ad.id = a.anio_division_id
  LEFT JOIN grupos_taller g ON g.id = a.grupo_taller_id
 WHERE a.activo = 1
 ORDER BY ad.anio_curso, ad.division, m.nombre;

PRINT '=== 8. Materias por curso (materias_curso) ===';
IF OBJECT_ID(N'dbo.materias_curso', N'U') IS NOT NULL
  EXEC (N'SELECT CONCAT(ad.anio_curso, N''° '', ad.division) AS curso, COUNT(*) AS materias,
              SUM(CASE WHEN mc.tipo = N''taller'' THEN 1 ELSE 0 END) AS de_taller
         FROM materias_curso mc JOIN anios_divisiones ad ON ad.id = mc.anio_division_id
        WHERE mc.activo = 1
        GROUP BY ad.anio_curso, ad.division ORDER BY ad.anio_curso, ad.division');

PRINT '=== 9. Catedras que apuntan a algo que no existe (deberia salir vacio) ===';
SELECT a.id, a.docente_id, a.materia_id, a.anio_division_id
  FROM asignaciones_docentes a
  LEFT JOIN usuarios u ON u.id = a.docente_id
  LEFT JOIN materias m ON m.id = a.materia_id
  LEFT JOIN anios_divisiones ad ON ad.id = a.anio_division_id
 WHERE a.activo = 1 AND (u.id IS NULL OR m.id IS NULL OR (a.anio_division_id IS NOT NULL AND ad.id IS NULL));

PRINT '=== 10. Datos que todavia se guardan en tablas ps_* (JSON) ===';
SELECT t.name AS tabla, SUM(p.rows) AS filas
  FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
 WHERE t.name LIKE N'ps[_]%'
 GROUP BY t.name ORDER BY filas DESC;
