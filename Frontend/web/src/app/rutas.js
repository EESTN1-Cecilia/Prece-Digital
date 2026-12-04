/* Tabla de rutas de la aplicacion.

   Un solo lugar declara, por ruta, si es publica, que roles la abren y que
   permisos exige. Agregar una pantalla o cambiar quien entra es tocar esta
   tabla y nada mas: ninguna vista repite la comprobacion por su cuenta.

   El orden importa: la primera coincidencia gana, asi que las rutas fijas van
   antes que las que tienen parametro ("#/usuarios/nuevo" antes que
   "#/usuarios/:id").

   Campos:
     patron           "#/usuarios/:id"; `:algo` toma cualquier segmento
     vista            componente a renderizar
     roles            codigos de rol que pueden entrar (vacio: cualquiera)
     permisos         permisos necesarios; alcanza con uno
     todosLosPermisos exige la lista completa en lugar de uno
     enMenu           aparece en menus y enlaces de navegacion
     titulo           nombre legible, para menus, migas y acceso denegado
     seccion          agrupa la entrada en el menu lateral
     icono            icono del menu (archivo de public/assets/icons)
     padre            ruta de la que cuelga, para armar las migas
     publica          se ve sin iniciar sesion y se dibuja con el layout del sitio
                      (encabezado y pie) en lugar del layout de la aplicacion */

import PreceptorInicioView from "../modules/dashboard/preceptor-inicio-view.js";
import DirectorDashboardView from "../modules/director/director-dashboard-view.js";
import AnnualManagementView from "../modules/director/annual-management-view.js";
import SecretariaDashboardView from "../modules/secretaria/secretaria-dashboard-view.js";
import PaseAnioView from "../modules/secretaria/pase-anio-view.js";
import EgresadosView from "../modules/secretaria/egresados-view.js";
import JefaturaDashboardView from "../modules/jefatura/jefatura-dashboard-view.js";
import ServerDashboardView from "../modules/server/server-dashboard-view.js";
import DocenteDashboardView from "../modules/docente/docente-dashboard-view.js";
import DocenteAsistenciasView from "../modules/docente/docente-asistencias-view.js";
import MisAulasView from "../modules/aula/mis-aulas-view.js";
import AulaView from "../modules/aula/aula-view.js";
import { conDrive } from "../modules/aula/aula-drive.js";

/* Aula Prece pide conectar el Drive del docente antes de entrar. */
const MisAulasConDrive = conDrive(MisAulasView);
const AulaConDrive = conDrive(AulaView);
import DocenteCursosView from "../modules/docente/docente-cursos-view.js";
import DocenteInformesView from "../modules/docente/docente-informes-view.js";
import BoletinesListView from "../modules/students/boletines-list-view.js";
import CursosListView from "../modules/schools/cursos-list-view.js";
import CargarAlumnoView from "../modules/students/cargar-alumno-view.js";
import AlumnosListView from "../modules/students/alumnos-list-view.js";
import AlumnoResumenView from "../modules/students/alumno-resumen-view.js";
import AlumnoPerfilView from "../modules/students/alumno-perfil-view.js";
import ObservacionesView from "../modules/preceptoria/observaciones-view.js";
import AsistenciasView from "../modules/attendance/asistencias-view.js";
import ConfiguracionView from "../modules/attendance/configuracion-view.js";
import NotificacionesView from "../modules/notifications/notificaciones-view.js";
import CalendarioView from "../modules/calendario/calendario-view.js";
import LoginView from "../modules/auth/login-view.js";
import InviteView from "../modules/auth/invite-view.js";
import RecuperarView from "../modules/auth/recuperar-view.js";
import UsuariosView from "../modules/identity/usuarios-view.js";
import UsuarioDetalleView from "../modules/identity/usuario-detalle-view.js";
import UsuarioFormularioView from "../modules/identity/usuario-formulario-view.js";
import RolesView from "../modules/identity/roles-view.js";
import PerfilView from "../modules/identity/perfil-view.js";
import InventarioListView from "../modules/server/inventario/inventario-list-view.js";
import MaterialFormView from "../modules/server/inventario/material-form-view.js";
import MaterialDetalleView from "../modules/server/inventario/material-detalle-view.js";
import InicioAlumnoView from "../modules/alumno-portal/inicio-view.js";
import BoletinAlumnoView from "../modules/alumno-portal/boletin-view.js";
import AsistenciasAlumnoView from "../modules/alumno-portal/asistencias-view.js";
import SituacionAlumnoView from "../modules/alumno-portal/situacion-view.js";
import NovedadesAlumnoView from "../modules/alumno-portal/novedades-view.js";
import ReportesAlumnoView from "../modules/alumno-portal/reportes-view.js";
import PreviasAlumnoView from "../modules/alumno-portal/previas-view.js";
import CuentaAlumnoView from "../modules/alumno-portal/cuenta-view.js";
import { conPortal } from "../modules/alumno-portal/portal-layout.js";
import { PERMISOS } from "../utils/permisos.js";
import InicioView from "./inicio.js";
import PaginaInstitucionalView from "../modules/institucional/pagina-institucional-view.js";

export const RUTAS = [
  {
    patron: "#/nosotros",
    titulo: "Sobre Nosotros",
    vista: PaginaInstitucionalView,
    propiedades: { pagina: "nosotros" },
    publica: true
  },
  {
    patron: "#/soporte",
    titulo: "Soporte",
    vista: PaginaInstitucionalView,
    propiedades: { pagina: "soporte" },
    publica: true
  },
  {
    patron: "#/privacidad",
    titulo: "Privacidad",
    vista: PaginaInstitucionalView,
    propiedades: { pagina: "privacidad" },
    publica: true
  },
  {
    patron: "#/contacto",
    titulo: "Contacto",
    vista: PaginaInstitucionalView,
    propiedades: { pagina: "contacto" },
    publica: true
  },
  {
    patron: "#/login",
    titulo: "Iniciar sesion",
    vista: LoginView,
    publica: true
  },
  {
    patron: "#/activar",
    titulo: "Activar cuenta",
    vista: LoginView,
    propiedades: { titulo: "Activar Cuenta" },
    publica: true
  },
  {
    patron: "#/recuperar",
    titulo: "Recuperar contraseña",
    vista: RecuperarView,
    publica: true
  },
  /* Portal del alumno: solo el rol alumno. Tiene su propio marco y navegacion
     (modules/alumno-portal/portal-layout.js), por eso no entra en el menu del
     personal. El alumno entra por el login general (#/login). El backend
     vuelve a validar cada pedido. */
  {
    patron: "#/mi-perfil",
    titulo: "Inicio",
    vista: conPortal(InicioAlumnoView, "inicio"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/mi-perfil/boletin",
    titulo: "Mi Boletín",
    vista: conPortal(BoletinAlumnoView, "boletin"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/mi-perfil/asistencias",
    titulo: "Mis Asistencias",
    vista: conPortal(AsistenciasAlumnoView, "asistencias"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/mi-perfil/situacion-academica",
    titulo: "Mi Situación Académica",
    vista: conPortal(SituacionAlumnoView, "situacion"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/mi-perfil/novedades",
    titulo: "Novedades",
    vista: conPortal(NovedadesAlumnoView, "novedades"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/mi-perfil/reportes",
    titulo: "Mis Reportes",
    vista: conPortal(ReportesAlumnoView, "reportes"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/mi-perfil/previas",
    titulo: "Mis Previas",
    vista: conPortal(PreviasAlumnoView, "previas"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/mi-perfil/cuenta",
    titulo: "Mi Cuenta",
    vista: conPortal(CuentaAlumnoView, "cuenta"),
    roles: ["alumno"],
    portalAlumno: true
  },
  {
    patron: "#/inicio",
    titulo: "Inicio",
    vista: InicioView,
    seccion: "General",
    icono: "clipboard",
    enMenu: true
  },
  {
    patron: "#/director",
    titulo: "Tablero de Dirección",
    vista: DirectorDashboardView,
    seccion: "General",
    icono: "academic",
    padre: "#/inicio",
    roles: ["director", "admin"],
    permisos: [PERMISOS.usuariosLeer],
    enMenu: true
  },
  {
    patron: "#/inicio-director",
    titulo: "Tablero de Dirección",
    vista: DirectorDashboardView,
    padre: "#/inicio",
    roles: ["director", "admin"],
    permisos: [PERMISOS.usuariosLeer]
  },
  {
    patron: "#/gestion-anual",
    titulo: "Cierre e informes anuales",
    vista: AnnualManagementView,
    seccion: "Dirección",
    icono: "academic",
    padre: "#/director",
    roles: ["director", "admin"],
    permisos: [PERMISOS.gestionAnualLeer],
    enMenu: true
  },
  {
    patron: "#/preceptoria",
    titulo: "Tablero de preceptoria",
    vista: PreceptorInicioView,
    seccion: "General",
    icono: "attendance",
    padre: "#/inicio",
    roles: ["preceptor", "director", "admin"],
    permisos: [PERMISOS.alumnosLeer],
    enMenu: true
  },
  {
    patron: "#/secretaria",
    titulo: "Tablero de secretaria",
    vista: SecretariaDashboardView,
    seccion: "General",
    icono: "students",
    padre: "#/inicio",
    roles: ["secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.alumnosEditar],
    enMenu: true
  },
  {
    patron: "#/jefatura",
    titulo: "Panel de jefatura",
    vista: JefaturaDashboardView,
    seccion: "General",
    icono: "academic",
    padre: "#/inicio",
    roles: ["jefe_area", "director", "admin"],
    permisos: [PERMISOS.academicosLeer, PERMISOS.horariosLeer],
    todosLosPermisos: true,
    enMenu: true
  },
  {
    patron: "#/secretaria/pase-de-anio",
    titulo: "Pase de año",
    vista: PaseAnioView,
    seccion: "General",
    icono: "students",
    padre: "#/secretaria",
    roles: ["secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.movimientosGestionar],
    enMenu: true
  },
  {
    patron: "#/secretaria/egresados",
    titulo: "Egresados",
    vista: EgresadosView,
    seccion: "General",
    icono: "clipboard",
    padre: "#/secretaria",
    roles: ["secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.movimientosGestionar],
    enMenu: true
  },
  {
    patron: "#/inicio-secretaria",
    titulo: "Tablero de secretaria",
    vista: SecretariaDashboardView,
    padre: "#/inicio",
    roles: ["secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.alumnosEditar]
  },
  {
    patron: "#/docente",
    titulo: "Tablero Docente",
    vista: DocenteDashboardView,
    padre: "#/inicio",
    roles: ["docente", "director", "admin"]
  },
  {
    patron: "#/docente/cursos",
    titulo: "Cursos a Cargo",
    vista: DocenteCursosView,
    seccion: "General",
    icono: "academic",
    padre: "#/inicio",
    roles: ["docente", "director", "admin"],
    enMenu: true
  },
  {
    patron: "#/cursos-a-cargo",
    titulo: "Cursos a Cargo",
    vista: DocenteCursosView,
    padre: "#/inicio",
    roles: ["docente", "director", "admin"]
  },
  {
    patron: "#/docente/asistencias",
    titulo: "Asistencia de Clase",
    vista: DocenteAsistenciasView,
    seccion: "General",
    icono: "clipboard",
    padre: "#/inicio",
    roles: ["docente", "director", "admin"],
    enMenu: true
  },
  /* Aula Prece (piloto): solo para las cuentas que el servidor habilita
     (usuario.funcionesPiloto incluye "aula"); el resto no ve la opcion. */
  {
    patron: "#/aula",
    titulo: "Aula Prece",
    vista: MisAulasConDrive,
    seccion: "General",
    icono: "academic",
    padre: "#/inicio",
    piloto: "aula",
    enMenu: true
  },
  {
    patron: "#/aula/:aulaId/:seccion",
    titulo: "Aula Prece",
    vista: AulaConDrive,
    padre: "#/aula",
    piloto: "aula"
  },
  {
    patron: "#/aula/:aulaId",
    titulo: "Aula Prece",
    vista: AulaConDrive,
    padre: "#/aula",
    piloto: "aula"
  },
  {
    patron: "#/docente/informes",
    titulo: "Informes de Dirección",
    vista: DocenteInformesView,
    seccion: "General",
    icono: "clipboard",
    padre: "#/inicio",
    roles: ["docente"],
    enMenu: true
  },
  {
    patron: "#/asistencias/:cursoId",
    titulo: "Planilla de Asistencia",
    vista: AsistenciasView,
    padre: "#/asistencias",
    roles: ["preceptor", "secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.alumnosLeer]
  },
  {
    patron: "#/asistencias",
    titulo: "Planilla de Asistencias",
    vista: AsistenciasView,
    seccion: "General",
    icono: "clipboard",
    padre: "#/inicio",
    permisos: [PERMISOS.alumnosLeer],
    roles: ["docente", "preceptor", "secretario", "secretaria", "director", "admin"],
    enMenu: true
  },
  {
    patron: "#/boletines",
    titulo: "Boletines",
    vista: BoletinesListView,
    seccion: "General",
    icono: "academic",
    padre: "#/inicio",
    permisos: [PERMISOS.alumnosLeer],
    roles: ["docente", "preceptor", "secretario", "secretaria", "director", "admin"],
    enMenu: true
  },
  {
    patron: "#/server",
    titulo: "Tablero de Server",
    vista: ServerDashboardView,
    seccion: "Server",
    icono: "filter",
    padre: "#/inicio",
    roles: ["server", "director", "admin"],
    permisos: [PERMISOS.inventoryLeer],
    enMenu: true
  },
  {
    patron: "#/inicio-server",
    titulo: "Tablero de Server",
    vista: ServerDashboardView,
    padre: "#/inicio",
    roles: ["server", "director", "admin"],
    permisos: [PERMISOS.inventoryLeer]
  },
  {
    patron: "#/inventario/nuevo",
    titulo: "Registrar material",
    vista: MaterialFormView,
    padre: "#/inventario",
    roles: ["server", "director", "admin"],
    permisos: [PERMISOS.inventoryCrear]
  },
  {
    patron: "#/inventario/:id/editar",
    titulo: "Modificar material",
    vista: MaterialFormView,
    padre: "#/inventario/:id",
    roles: ["server", "director", "admin"],
    permisos: [PERMISOS.inventoryEditar]
  },
  {
    patron: "#/inventario/:id",
    titulo: "Detalle del material",
    vista: MaterialDetalleView,
    padre: "#/inventario",
    roles: ["server", "director", "admin"],
    permisos: [PERMISOS.inventoryLeer]
  },
  {
    patron: "#/inventario",
    titulo: "Inventario",
    vista: InventarioListView,
    seccion: "Server",
    icono: "clipboard",
    padre: "#/server",
    roles: ["server", "director", "admin"],
    permisos: [PERMISOS.inventoryLeer],
    enMenu: true
  },
  {
    patron: "#/preceptoria/observaciones",
    titulo: "Observaciones",
    vista: ObservacionesView,
    seccion: "General",
    icono: "activity",
    padre: "#/inicio",
    roles: ["docente", "preceptor", "secretario", "secretaria", "director", "admin", "jefe_area"],
    permisos: [PERMISOS.observacionesLeer],
    enMenu: true
  },
  {
    patron: "#/calendario",
    titulo: "Calendario escolar y docente",
    vista: CalendarioView,
    seccion: "General",
    icono: "clipboard",
    padre: "#/inicio",
    enMenu: true
  },
  {
    patron: "#/notificaciones",
    titulo: "Notificaciones y Alertas",
    vista: NotificacionesView,
    seccion: "General",
    icono: "alert",
    padre: "#/inicio"
  },
  {
    patron: "#/alumnos/cargar",
    titulo: "Cargar alumno",
    vista: CargarAlumnoView,
    padre: "#/alumnos",
    roles: ["secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.alumnosCrear]
  },
  {
    patron: "#/alumnos/nuevo",
    titulo: "Cargar alumno",
    vista: CargarAlumnoView,
    seccion: "General",
    icono: "clipboard",
    padre: "#/alumnos",
    roles: ["secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.alumnosCrear],
    enMenu: true
  },
  {
    patron: "#/alumnos/buscar",
    titulo: "Listado de Alumnos",
    vista: AlumnosListView,
    padre: "#/inicio",
    permisos: [PERMISOS.alumnosLeer]
  },
  {
    patron: "#/alumnos/:id/perfil",
    titulo: "Perfil completo del alumno",
    vista: AlumnoPerfilView,
    padre: "#/alumnos/:id",
    permisos: [PERMISOS.alumnosLeer]
  },
  {
    patron: "#/alumnos/:id/ficha",
    titulo: "Ficha del alumno",
    vista: AlumnoResumenView,
    padre: "#/alumnos",
    permisos: [PERMISOS.alumnosLeer]
  },
  {
    patron: "#/alumnos/:id",
    titulo: "Ficha del alumno",
    vista: AlumnoResumenView,
    padre: "#/alumnos",
    permisos: [PERMISOS.alumnosLeer]
  },
  {
    patron: "#/alumnos",
    titulo: "Alumnos",
    vista: AlumnosListView,
    seccion: "General",
    icono: "people",
    padre: "#/inicio",
    roles: ["docente", "preceptor", "secretario", "secretaria", "director", "admin", "jefe_area"],
    permisos: [PERMISOS.alumnosLeer],
    enMenu: true
  },
  {
    patron: "#/cursos",
    titulo: "Cursos",
    vista: CursosListView,
    seccion: "General",
    icono: "academic",
    padre: "#/inicio",
    roles: ["preceptor", "secretario", "secretaria", "director", "admin"],
    permisos: [PERMISOS.alumnosLeer],
    enMenu: true
  },
  {
    patron: "#/invitar",
    titulo: "Invitar usuario",
    vista: InviteView,
    padre: "#/usuarios",
    roles: ["director", "admin"],
    permisos: [PERMISOS.usuariosCrear]
  },
  {
    patron: "#/usuarios/nuevo",
    titulo: "Nuevo usuario",
    vista: UsuarioFormularioView,
    padre: "#/usuarios",
    roles: ["director", "admin"],
    permisos: [PERMISOS.usuariosCrear]
  },
  {
    patron: "#/usuarios/:id/editar",
    titulo: "Editar usuario",
    vista: UsuarioFormularioView,
    padre: "#/usuarios/:id",
    roles: ["director", "admin"],
    permisos: [PERMISOS.usuariosEditar]
  },
  {
    patron: "#/usuarios/:id",
    titulo: "Detalle del usuario",
    vista: UsuarioDetalleView,
    padre: "#/usuarios",
    roles: ["director", "admin"],
    permisos: [PERMISOS.usuariosLeer]
  },
  {
    patron: "#/usuarios",
    titulo: "Usuarios",
    vista: UsuariosView,
    seccion: "Identidad y acceso",
    icono: "people",
    padre: "#/inicio",
    roles: ["director", "admin"],
    permisos: [PERMISOS.usuariosLeer],
    enMenu: true
  },
  {
    patron: "#/roles",
    titulo: "Roles y permisos",
    vista: RolesView,
    seccion: "Identidad y acceso",
    icono: "filter",
    padre: "#/inicio",
    roles: ["director", "admin"],
    permisos: [PERMISOS.rolesLeer],
    enMenu: true
  },
  {
    patron: "#/perfil",
    titulo: "Mi Perfil",
    vista: PerfilView,
    padre: "#/inicio"
  },
  {
    patron: "#/configuracion",
    titulo: "Configuración",
    vista: ConfiguracionView,
    seccion: "Gestión institucional",
    icono: "settings",
    padre: "#/inicio",
    permisos: [PERMISOS.alertasAsistenciaLeer],
    enMenu: true
  }
];

/* Adonde vuelve alguien que llego a una pantalla que no puede ver. */
export const RUTA_INICIO = "#/inicio";
export const RUTA_LOGIN = "#/login";
export const RUTA_INICIO_ALUMNO = "#/mi-perfil";

/* Rutas del portal del alumno (marco propio, sin encabezado del personal). */
export function esRutaPortalAlumno(hash = "") {
  return hash === RUTA_INICIO_ALUMNO || hash.startsWith(`${RUTA_INICIO_ALUMNO}/`);
}
