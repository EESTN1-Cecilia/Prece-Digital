/* Tablas relacionales de Aula Prece (SQL Server). Cada entidad tiene su tabla y
   se vinculan por claves foraneas; nada se guarda como JSON.

     aula_aulas ──< aula_publicaciones ──< aula_publicacion_opciones
         │    └──< aula_trabajos
         │    └──< aula_evaluaciones ──< aula_preguntas ──< aula_opciones
         └──< aula_notas (alumno x trabajo/evaluacion)

   `columnas` es la lista blanca de lo que se puede leer y escribir de cada tabla:
   los repositorios arman las consultas solo con estos nombres. */

export const TABLAS = {
  aulas: {
    tabla: "aula_aulas",
    columnas: {
      docente_email: "NVARCHAR(254) NOT NULL",
      catedra_id: "NVARCHAR(80) NULL",
      anio: "INT NOT NULL",
      division: "NVARCHAR(4) NOT NULL",
      grupo_taller: "NVARCHAR(10) NULL",
      materia: "NVARCHAR(120) NOT NULL",
      tipo: "NVARCHAR(10) NOT NULL",
      de_prueba: "BIT NOT NULL CONSTRAINT df_aula_aulas_prueba DEFAULT 0",
      /* Encabezado personalizable (NULL = valor por defecto). */
      icono: "NVARCHAR(30) NULL",
      portada: "NVARCHAR(30) NULL",
      portada_imagen: "NVARCHAR(MAX) NULL",
      icono_imagen: "NVARCHAR(MAX) NULL",
      nombre_visible: "NVARCHAR(120) NULL",
      frase: "NVARCHAR(160) NULL",
      muestra_docente: "BIT NULL",
      muestra_curso: "BIT NULL",
      muestra_companeros: "BIT NULL",
      muestra_vencimiento: "BIT NULL"
    },
    indices: ["CREATE INDEX ix_aula_aulas_docente ON dbo.aula_aulas (docente_email) WHERE activo = 1"]
  },
  publicaciones: {
    tabla: "aula_publicaciones",
    padre: { columna: "aula_id", tabla: "aula_aulas" },
    columnas: {
      aula_id: "INT NOT NULL",
      tipo: "NVARCHAR(20) NOT NULL",
      titulo: "NVARCHAR(200) NULL",
      texto: "NVARCHAR(MAX) NOT NULL",
      enlace: "NVARCHAR(500) NULL",
      fijada: "BIT NOT NULL CONSTRAINT df_aula_publicaciones_fijada DEFAULT 0",
      autor_email: "NVARCHAR(254) NOT NULL",
      /* Orden manual (menor = mas arriba), fecha del recordatorio y cuando se edito por ultima vez. */
      orden: "INT NOT NULL CONSTRAINT df_aula_publicaciones_orden DEFAULT 0",
      para_fecha: "NVARCHAR(10) NULL",
      editado_en: "DATETIME2 NULL"
    }
  },
  opcionesPublicacion: {
    tabla: "aula_publicacion_opciones",
    padre: { columna: "publicacion_id", tabla: "aula_publicaciones" },
    columnas: {
      publicacion_id: "INT NOT NULL",
      orden: "INT NOT NULL",
      texto: "NVARCHAR(200) NOT NULL"
    }
  },
  trabajos: {
    tabla: "aula_trabajos",
    padre: { columna: "aula_id", tabla: "aula_aulas" },
    columnas: {
      aula_id: "INT NOT NULL",
      unidad: "NVARCHAR(120) NULL",
      titulo: "NVARCHAR(200) NOT NULL",
      consigna: "NVARCHAR(MAX) NOT NULL",
      enlace: "NVARCHAR(500) NULL",
      vence_en: "DATETIME2 NULL",
      con_nota: "BIT NOT NULL CONSTRAINT df_aula_trabajos_nota DEFAULT 1",
      cuenta_para: "NVARCHAR(20) NULL",
      peso: "INT NULL",
      estado: "NVARCHAR(12) NOT NULL"
    }
  },
  evaluaciones: {
    tabla: "aula_evaluaciones",
    padre: { columna: "aula_id", tabla: "aula_aulas" },
    columnas: {
      aula_id: "INT NOT NULL",
      titulo: "NVARCHAR(200) NOT NULL",
      modalidad: "NVARCHAR(12) NOT NULL",
      fecha: "DATETIME2 NULL",
      duracion_min: "INT NULL",
      cuenta_para: "NVARCHAR(20) NULL",
      peso: "INT NULL",
      estado: "NVARCHAR(12) NOT NULL"
    }
  },
  preguntas: {
    tabla: "aula_preguntas",
    padre: { columna: "evaluacion_id", tabla: "aula_evaluaciones" },
    columnas: {
      evaluacion_id: "INT NOT NULL",
      orden: "INT NOT NULL",
      tipo: "NVARCHAR(12) NOT NULL",
      enunciado: "NVARCHAR(2000) NOT NULL",
      puntos: "INT NOT NULL"
    }
  },
  opciones: {
    tabla: "aula_opciones",
    padre: { columna: "pregunta_id", tabla: "aula_preguntas" },
    columnas: {
      pregunta_id: "INT NOT NULL",
      orden: "INT NOT NULL",
      texto: "NVARCHAR(400) NOT NULL",
      correcta: "BIT NOT NULL CONSTRAINT df_aula_opciones_correcta DEFAULT 0"
    }
  },
  notas: {
    tabla: "aula_notas",
    padre: { columna: "aula_id", tabla: "aula_aulas" },
    columnas: {
      aula_id: "INT NOT NULL",
      alumno_id: "NVARCHAR(80) NOT NULL",
      actividad_tipo: "NVARCHAR(12) NOT NULL",
      actividad_id: "INT NOT NULL",
      estado: "NVARCHAR(14) NOT NULL",
      nota: "DECIMAL(4,2) NULL",
      devolucion: "NVARCHAR(MAX) NULL"
    },
    indices: ["CREATE UNIQUE INDEX ux_aula_notas_actividad ON dbo.aula_notas (actividad_tipo, actividad_id, alumno_id) WHERE activo = 1"]
  }
,
  /* Cuenta de Google Drive que cada docente autoriza (scope drive.file). El token de
     renovacion se guarda CIFRADO (AES-256-GCM con DRIVE_TOKEN_KEY), nunca en claro. */
  cuentasDrive: {
    tabla: "aula_drive_cuentas",
    columnas: {
      docente_email: "NVARCHAR(254) NOT NULL",
      google_email: "NVARCHAR(254) NOT NULL",
      refresh_token: "NVARCHAR(MAX) NOT NULL",
      carpeta_id: "NVARCHAR(100) NULL"
    },
    indices: ["CREATE UNIQUE INDEX ux_aula_drive_docente ON dbo.aula_drive_cuentas (docente_email) WHERE activo = 1"]
  },
  /* Adjuntos del muro y de los trabajos. Los nuevos viven en el Drive del docente (solo se
     guarda nombre, tamano y enlace); los viejos, subidos antes, siguen en la base (VARBINARY).
     Se sube primero y se vincula al publicar. */
  archivos: {
    tabla: "aula_archivos",
    padre: { columna: "aula_id", tabla: "aula_aulas" },
    columnas: {
      aula_id: "INT NOT NULL",
      nombre: "NVARCHAR(200) NOT NULL",
      tipo: "NVARCHAR(150) NOT NULL",
      tamano: "INT NOT NULL",
      contenido: "VARBINARY(MAX) NULL",
      drive_id: "NVARCHAR(100) NULL",
      enlace_drive: "NVARCHAR(500) NULL",
      autor_email: "NVARCHAR(254) NOT NULL",
      publicacion_id: "INT NULL",
      trabajo_id: "INT NULL"
    },
    indices: ["CREATE INDEX ix_aula_archivos_aula ON dbo.aula_archivos (aula_id) WHERE activo = 1"]
  }
};

/* Orden de creacion: primero las tablas padre. */
export const ORDEN = ["aulas", "publicaciones", "opcionesPublicacion", "trabajos", "evaluaciones", "preguntas", "opciones", "notas", "cuentasDrive", "archivos"];

/* Cambios sobre tablas que ya existen en produccion (se aplican al arrancar y son
   idempotentes): el texto con formato del muro y las consignas pasan a NVARCHAR(MAX). */
export const ALTERACIONES = [
  "IF COL_LENGTH(N'dbo.aula_publicaciones', N'texto') <> -1 ALTER TABLE dbo.aula_publicaciones ALTER COLUMN texto NVARCHAR(MAX) NOT NULL;",
  "IF COL_LENGTH(N'dbo.aula_trabajos', N'consigna') <> -1 ALTER TABLE dbo.aula_trabajos ALTER COLUMN consigna NVARCHAR(MAX) NOT NULL;",
  /* Muro: orden manual, fecha del recordatorio y marca de edicion. */
  "IF COL_LENGTH(N'dbo.aula_publicaciones', N'orden') IS NULL ALTER TABLE dbo.aula_publicaciones ADD orden INT NOT NULL CONSTRAINT df_aula_publicaciones_orden DEFAULT 0;",
  "IF COL_LENGTH(N'dbo.aula_publicaciones', N'para_fecha') IS NULL ALTER TABLE dbo.aula_publicaciones ADD para_fecha NVARCHAR(10) NULL;",
  "IF COL_LENGTH(N'dbo.aula_publicaciones', N'editado_en') IS NULL ALTER TABLE dbo.aula_publicaciones ADD editado_en DATETIME2 NULL;",
  /* Encabezado del aula. */
  "IF COL_LENGTH(N'dbo.aula_aulas', N'icono') IS NULL ALTER TABLE dbo.aula_aulas ADD icono NVARCHAR(30) NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'portada') IS NULL ALTER TABLE dbo.aula_aulas ADD portada NVARCHAR(30) NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'portada_imagen') IS NULL ALTER TABLE dbo.aula_aulas ADD portada_imagen NVARCHAR(MAX) NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'icono_imagen') IS NULL ALTER TABLE dbo.aula_aulas ADD icono_imagen NVARCHAR(MAX) NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'nombre_visible') IS NULL ALTER TABLE dbo.aula_aulas ADD nombre_visible NVARCHAR(120) NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'frase') IS NULL ALTER TABLE dbo.aula_aulas ADD frase NVARCHAR(160) NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'muestra_docente') IS NULL ALTER TABLE dbo.aula_aulas ADD muestra_docente BIT NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'muestra_curso') IS NULL ALTER TABLE dbo.aula_aulas ADD muestra_curso BIT NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'muestra_companeros') IS NULL ALTER TABLE dbo.aula_aulas ADD muestra_companeros BIT NULL;",
  "IF COL_LENGTH(N'dbo.aula_aulas', N'muestra_vencimiento') IS NULL ALTER TABLE dbo.aula_aulas ADD muestra_vencimiento BIT NULL;",
  /* La devolucion de una nota admite formato (mini editor): pasa a NVARCHAR(MAX). */
  "IF COL_LENGTH(N'dbo.aula_notas', N'devolucion') <> -1 ALTER TABLE dbo.aula_notas ALTER COLUMN devolucion NVARCHAR(MAX) NULL;",
  /* Adjuntos en Drive: el contenido pasa a ser opcional y se suman el id y el enlace del archivo. */
  "IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.aula_archivos') AND name = N'contenido' AND is_nullable = 0) ALTER TABLE dbo.aula_archivos ALTER COLUMN contenido VARBINARY(MAX) NULL;",
  "IF COL_LENGTH(N'dbo.aula_archivos', N'drive_id') IS NULL ALTER TABLE dbo.aula_archivos ADD drive_id NVARCHAR(100) NULL;",
  "IF COL_LENGTH(N'dbo.aula_archivos', N'enlace_drive') IS NULL ALTER TABLE dbo.aula_archivos ADD enlace_drive NVARCHAR(500) NULL;"
];

/* camelCase <-> snake_case para pasar entre la API y las columnas. */
export const aColumna = (campo) => campo.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`);
export const aCampo = (columna) => columna.replace(/_([a-z])/g, (_, letra) => letra.toUpperCase());
