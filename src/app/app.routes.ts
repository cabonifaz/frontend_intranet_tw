import { Routes } from '@angular/router';
import { autenticacionGuard } from './core/guards/autenticacion.guard';
import { cambioContrasenaGuard } from './core/guards/cambio-contrasena.guard';
import { permisoRutaGuard } from './core/guards/permiso-ruta.guard';
import { AppLayoutComponent } from './shared/layout/app-layout/app-layout.component';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/autenticacion/login/login.component').then(
        m => m.LoginComponent
      ),
  },
  {
    // Pantalla standalone (sin AppLayout). Solo accesible si el usuario está autenticado.
    path: 'cambiar-contrasena',
    canActivate: [autenticacionGuard],
    loadComponent: () =>
      import('./features/autenticacion/cambiar-contrasena/cambiar-contrasena.component').then(
        m => m.CambiarContrasenaComponent
      ),
  },
  {
    path: '',
    component: AppLayoutComponent,
    canActivate: [autenticacionGuard, cambioContrasenaGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            m => m.DashboardComponent
          ),
      },
      {
        path: 'styleguide',
        loadComponent: () =>
          import('./features/styleguide/styleguide.component').then(
            m => m.StyleguideComponent
          ),
      },
      {
        path: 'maestros',
        loadComponent: () =>
          import('./features/maestros/maestros-hub/maestros-hub.component').then(
            m => m.MaestrosHubComponent
          ),
      },
      {
        path: 'directorio',
        loadComponent: () =>
          import('./features/directorio/lista-directorio/lista-directorio.component').then(
            m => m.ListaDirectorioComponent
          ),
      },
      {
        path: 'notificaciones',
        loadComponent: () =>
          import('./features/notificaciones/centro-notificaciones/centro-notificaciones.component').then(
            m => m.CentroNotificacionesComponent
          ),
      },
      {
        path: 'maestros/clientes',
        loadComponent: () =>
          import('./features/maestros/clientes/lista-clientes/lista-clientes.component').then(
            m => m.ListaClientesComponent
          ),
      },
      {
        path: 'maestros/clientes/nuevo',
        loadComponent: () =>
          import('./features/maestros/clientes/ficha-cliente/ficha-cliente.component').then(
            m => m.FichaClienteComponent
          ),
      },
      {
        path: 'maestros/clientes/:id',
        loadComponent: () =>
          import('./features/maestros/clientes/ficha-cliente/ficha-cliente.component').then(
            m => m.FichaClienteComponent
          ),
      },
      {
        path: 'maestros/categorias',
        loadComponent: () =>
          import('./features/maestros/categorias/lista-categorias/lista-categorias.component').then(
            m => m.ListaCategoriasComponent
          ),
      },
      {
        path: 'maestros/usuarios',
        loadComponent: () =>
          import('./features/maestros/usuarios/lista-usuarios/lista-usuarios.component').then(
            m => m.ListaUsuariosComponent
          ),
      },
      {
        path: 'maestros/usuarios/nuevo',
        loadComponent: () =>
          import('./features/maestros/usuarios/ficha-usuario/ficha-usuario.component').then(
            m => m.FichaUsuarioComponent
          ),
      },
      {
        path: 'maestros/usuarios/:id',
        loadComponent: () =>
          import('./features/maestros/usuarios/ficha-usuario/ficha-usuario.component').then(
            m => m.FichaUsuarioComponent
          ),
      },
      {
        path: 'maestros/textos-base',
        loadComponent: () =>
          import('./features/maestros/textos-base/lista-textos-base/lista-textos-base.component').then(
            m => m.ListaTextosBaseComponent
          ),
      },
      {
        path: 'maestros/textos-base/nuevo',
        loadComponent: () =>
          import('./features/maestros/textos-base/ficha-texto-base/ficha-texto-base.component').then(
            m => m.FichaTextoBaseComponent
          ),
      },
      {
        path: 'maestros/textos-base/:id',
        loadComponent: () =>
          import('./features/maestros/textos-base/ficha-texto-base/ficha-texto-base.component').then(
            m => m.FichaTextoBaseComponent
          ),
      },
      {
        path: 'maestros/suministros',
        loadComponent: () =>
          import('./features/maestros/suministros/lista-suministros/lista-suministros.component').then(
            m => m.ListaSuministrosComponent
          ),
      },
      {
        path: 'maestros/suministros/nuevo',
        loadComponent: () =>
          import('./features/maestros/suministros/ficha-suministro/ficha-suministro.component').then(
            m => m.FichaSuministroComponent
          ),
      },
      {
        path: 'maestros/suministros/:id',
        loadComponent: () =>
          import('./features/maestros/suministros/ficha-suministro/ficha-suministro.component').then(
            m => m.FichaSuministroComponent
          ),
      },
      {
        path: 'maestros/procedimientos',
        loadComponent: () =>
          import('./features/maestros/procedimientos/lista-procedimientos/lista-procedimientos.component').then(
            m => m.ListaProcedimientosComponent
          ),
      },
      {
        path: 'maestros/procedimientos/nuevo',
        loadComponent: () =>
          import('./features/maestros/procedimientos/ficha-procedimiento/ficha-procedimiento.component').then(
            m => m.FichaProcedimientoComponent
          ),
      },
      {
        path: 'maestros/procedimientos/:id',
        loadComponent: () =>
          import('./features/maestros/procedimientos/ficha-procedimiento/ficha-procedimiento.component').then(
            m => m.FichaProcedimientoComponent
          ),
      },
      {
        path: 'maestros/equipos',
        loadComponent: () =>
          import('./features/maestros/equipos-cliente/lista-equipos-cliente/lista-equipos-cliente.component').then(
            m => m.ListaEquiposClienteComponent
          ),
      },
      {
        path: 'maestros/equipos/nuevo',
        loadComponent: () =>
          import('./features/maestros/equipos-cliente/ficha-equipo-cliente/ficha-equipo-cliente.component').then(
            m => m.FichaEquipoClienteComponent
          ),
      },
      {
        path: 'maestros/equipos/:id',
        loadComponent: () =>
          import('./features/maestros/equipos-cliente/ficha-equipo-cliente/ficha-equipo-cliente.component').then(
            m => m.FichaEquipoClienteComponent
          ),
      },
      {
        path: 'crm/propuestas',
        canActivate: [permisoRutaGuard('propuesta_ver')],
        loadComponent: () =>
          import('./features/crm/propuestas/lista-propuestas/lista-propuestas.component').then(
            m => m.ListaPropuestasComponent
          ),
      },
      {
        path: 'crm/visto-bueno',
        canActivate: [permisoRutaGuard('propuesta_vb_bandeja')],
        loadComponent: () =>
          import('./features/crm/visto-bueno/lista-visto-bueno/lista-visto-bueno.component').then(
            m => m.ListaVistoBuenoComponent
          ),
      },
      {
        path: 'crm/seguimiento',
        canActivate: [permisoRutaGuard('propuesta_seguimiento_bandeja')],
        loadComponent: () =>
          import('./features/crm/seguimiento/lista-seguimiento/lista-seguimiento.component').then(
            m => m.ListaSeguimientoComponent
          ),
      },
      {
        path: 'crm/ordenes-compra',
        loadComponent: () =>
          import('./features/crm/ordenes-compra/lista-ordenes-compra/lista-ordenes-compra.component').then(
            m => m.ListaOrdenesCompraComponent
          ),
      },
      {
        path: 'crm/ordenes-compra/nueva/:idPropuesta',
        loadComponent: () =>
          import('./features/crm/ordenes-compra/registrar-oc/registrar-oc.component').then(
            m => m.RegistrarOcComponent
          ),
      },
      {
        path: 'crm/ordenes-compra/:idOc/editar',
        loadComponent: () =>
          import('./features/crm/ordenes-compra/registrar-oc/registrar-oc.component').then(
            m => m.RegistrarOcComponent
          ),
      },
      {
        path: 'crm/ordenes-servicio',
        loadComponent: () =>
          import('./features/crm/ordenes-servicio/lista-ordenes-servicio/lista-ordenes-servicio.component').then(
            m => m.ListaOrdenesServicioComponent
          ),
      },
      {
        path: 'crm/ordenes-servicio/nueva/:idPropuesta',
        loadComponent: () =>
          import('./features/crm/ordenes-servicio/ficha-orden-servicio/ficha-orden-servicio.component').then(
            m => m.FichaOrdenServicioComponent
          ),
      },
      {
        path: 'crm/ordenes-servicio/:idOs/editar',
        loadComponent: () =>
          import('./features/crm/ordenes-servicio/ficha-orden-servicio/ficha-orden-servicio.component').then(
            m => m.FichaOrdenServicioComponent
          ),
      },
      // ─── Módulo 13 — Órdenes de Metrología (Sprint 6, réplica de M9) ──────
      {
        path: 'crm/ordenes-metrologia',
        loadComponent: () =>
          import('./features/crm/ordenes-metrologia/lista-ordenes-metrologia/lista-ordenes-metrologia.component').then(
            m => m.ListaOrdenesMetrologiaComponent
          ),
      },
      {
        path: 'crm/ordenes-metrologia/nueva/:idPropuesta',
        loadComponent: () =>
          import('./features/crm/ordenes-metrologia/ficha-orden-metrologia/ficha-orden-metrologia.component').then(
            m => m.FichaOrdenMetrologiaComponent
          ),
      },
      {
        path: 'crm/ordenes-metrologia/:idOm/editar',
        loadComponent: () =>
          import('./features/crm/ordenes-metrologia/ficha-orden-metrologia/ficha-orden-metrologia.component').then(
            m => m.FichaOrdenMetrologiaComponent
          ),
      },
      // ─── Módulo 8 — Programación Operativa (Sprint 5) ─────────────────────
      {
        path: 'operaciones/programacion',
        loadComponent: () =>
          import('./features/operaciones/programacion-operativa/lista-programacion-operativa/lista-programacion-operativa.component').then(
            m => m.ListaProgramacionOperativaComponent
          ),
      },
      {
        path: 'operaciones/programacion/masiva',
        loadComponent: () =>
          import('./features/operaciones/programacion-operativa/ficha-programar-masivo/ficha-programar-masivo.component').then(
            m => m.FichaProgramarMasivoComponent,
          ),
      },
      {
        path: 'operaciones/programacion/ordenes/:idOs/programar',
        loadComponent: () =>
          import('./features/operaciones/programacion-operativa/ficha-programar-os/ficha-programar-os.component').then(
            m => m.FichaProgramarOsComponent
          ),
      },
      {
        path: 'operaciones/programacion/:idProgramacion/reprogramar',
        loadComponent: () =>
          import('./features/operaciones/programacion-operativa/ficha-reprogramar/ficha-reprogramar.component').then(
            m => m.FichaReprogramarComponent
          ),
      },
      // ─── Módulo 11 — Seguimiento Operativo (Control de Campo) ────────────
      {
        path: 'operaciones/seguimiento-operativo',
        canActivate: [permisoRutaGuard('seg_bandeja')],
        loadComponent: () =>
          import('./features/operaciones/seguimiento-operativo/lista-seguimiento-operativo/lista-seguimiento-operativo.component').then(
            m => m.ListaSeguimientoOperativoComponent
          ),
      },
      {
        // HU-55 (nueva 2026-11-23): la Asistente / Jefe de Operaciones registra el informe
        // técnico desde la Intranet cuando el técnico no puede hacerlo desde la app móvil.
        path: 'operaciones/seguimiento-operativo/:idOs/equipos/:idEquipo/registrar-informe',
        canActivate: [permisoRutaGuard('seg_bandeja')],
        loadComponent: () =>
          import('./features/operaciones/seguimiento-operativo/ficha-registrar-informe/ficha-registrar-informe.component').then(
            m => m.FichaRegistrarInformeComponent
          ),
      },
      // ─── Módulo 12 — Revisión de Informes Técnicos ───────────────────────
      {
        path: 'servicio-tecnico/revision-informes',
        canActivate: [permisoRutaGuard('rt_bandeja')],
        loadComponent: () =>
          import('./features/servicio-tecnico/revision-informes/lista-revision-informes/lista-revision-informes.component').then(
            m => m.ListaRevisionInformesComponent
          ),
      },
      {
        // HU-58 (reescrita 2026-11-23): el supervisor ya no edita el informe original;
        // genera un informe complementario como entidad aparte.
        path: 'servicio-tecnico/revision-informes/complementarios/:idComplementario',
        canActivate: [permisoRutaGuard('rt_editar')],
        loadComponent: () =>
          import('./features/servicio-tecnico/revision-informes/ficha-informe-complementario/ficha-informe-complementario.component').then(
            m => m.FichaInformeComplementarioComponent
          ),
      },
      {
        // #4522 (observación cliente 18-dic-2026): el supervisor vuelve a poder editar el
        // informe original. v1 = foto del técnico (congelada en la 1ª edición); v2 = la vigente.
        path: 'servicio-tecnico/revision-informes/informes/:idInforme/editar',
        canActivate: [permisoRutaGuard('rt_editar')],
        loadComponent: () =>
          import('./features/servicio-tecnico/revision-informes/ficha-editar-informe-original/ficha-editar-informe-original.component').then(
            m => m.FichaEditarInformeOriginalComponent
          ),
      },
      {
        path: 'crm/expedientes-digitales',
        loadComponent: () =>
          import('./features/crm/expedientes-digitales/lista-expedientes/lista-expedientes.component').then(
            m => m.ListaExpedientesComponent
          ),
      },
      {
        path: 'crm/expedientes-digitales/:idExpediente',
        loadComponent: () =>
          import('./features/crm/expedientes-digitales/detalle-expediente/detalle-expediente.component').then(
            m => m.DetalleExpedienteComponent
          ),
      },
      {
        path: 'crm/propuestas/nueva',
        canActivate: [permisoRutaGuard('propuesta_guardar')],
        loadComponent: () =>
          import('./features/crm/propuestas/wizard/propuesta-wizard.component').then(
            m => m.PropuestaWizardComponent
          ),
        children: [
          { path: '', redirectTo: 'configuracion', pathMatch: 'full' },
          { path: 'configuracion',       loadComponent: () => import('./features/crm/propuestas/secciones/configuracion/configuracion.component').then(m => m.ConfiguracionComponent) },
          { path: 'propuesta',           loadComponent: () => import('./features/crm/propuestas/secciones/propuesta/propuesta.component').then(m => m.PropuestaComponent) },
          { path: 'opcionales',          loadComponent: () => import('./features/crm/propuestas/secciones/opcionales/opcionales.component').then(m => m.OpcionalesComponent) },
          { path: 'detalle',             loadComponent: () => import('./features/crm/propuestas/secciones/detalle/detalle.component').then(m => m.DetalleComponent) },
          { path: 'recomendaciones',     loadComponent: () => import('./features/crm/propuestas/secciones/recomendaciones/recomendaciones.component').then(m => m.RecomendacionesComponent) },
          { path: 'forma-pago',          loadComponent: () => import('./features/crm/propuestas/secciones/forma-pago/forma-pago.component').then(m => m.FormaPagoComponent) },
          { path: 'suministros-cliente', loadComponent: () => import('./features/crm/propuestas/secciones/suministros-cliente/suministros-cliente.component').then(m => m.SuministrosClienteComponent) },
          { path: 'condiciones',         loadComponent: () => import('./features/crm/propuestas/secciones/condiciones/condiciones.component').then(m => m.CondicionesComponent) },
          { path: 'listado-equipos',     loadComponent: () => import('./features/crm/propuestas/secciones/listado-equipos/listado-equipos.component').then(m => m.ListadoEquiposComponent) },
        ],
      },
      {
        path: 'crm/propuestas/:id/editar',
        canActivate: [permisoRutaGuard('propuesta_ver')],
        loadComponent: () =>
          import('./features/crm/propuestas/wizard/propuesta-wizard.component').then(
            m => m.PropuestaWizardComponent
          ),
        children: [
          { path: '', redirectTo: 'configuracion', pathMatch: 'full' },
          { path: 'configuracion',       loadComponent: () => import('./features/crm/propuestas/secciones/configuracion/configuracion.component').then(m => m.ConfiguracionComponent) },
          { path: 'propuesta',           loadComponent: () => import('./features/crm/propuestas/secciones/propuesta/propuesta.component').then(m => m.PropuestaComponent) },
          { path: 'opcionales',          loadComponent: () => import('./features/crm/propuestas/secciones/opcionales/opcionales.component').then(m => m.OpcionalesComponent) },
          { path: 'detalle',             loadComponent: () => import('./features/crm/propuestas/secciones/detalle/detalle.component').then(m => m.DetalleComponent) },
          { path: 'recomendaciones',     loadComponent: () => import('./features/crm/propuestas/secciones/recomendaciones/recomendaciones.component').then(m => m.RecomendacionesComponent) },
          { path: 'forma-pago',          loadComponent: () => import('./features/crm/propuestas/secciones/forma-pago/forma-pago.component').then(m => m.FormaPagoComponent) },
          { path: 'suministros-cliente', loadComponent: () => import('./features/crm/propuestas/secciones/suministros-cliente/suministros-cliente.component').then(m => m.SuministrosClienteComponent) },
          { path: 'condiciones',         loadComponent: () => import('./features/crm/propuestas/secciones/condiciones/condiciones.component').then(m => m.CondicionesComponent) },
          { path: 'listado-equipos',     loadComponent: () => import('./features/crm/propuestas/secciones/listado-equipos/listado-equipos.component').then(m => m.ListadoEquiposComponent) },
        ],
      },
      {
        path: 'crm/requerimientos',
        canActivate: [permisoRutaGuard('rq_ver')],
        loadComponent: () =>
          import('./features/crm/requerimientos/lista-requerimientos/lista-requerimientos.component').then(
            m => m.ListaRequerimientosComponent
          ),
      },
      {
        path: 'crm/requerimientos/nuevo',
        canActivate: [permisoRutaGuard('rq_guardar')],
        loadComponent: () =>
          import('./features/crm/requerimientos/ficha-requerimiento/ficha-requerimiento.component').then(
            m => m.FichaRequerimientoComponent
          ),
      },
      {
        path: 'crm/requerimientos/:id/editar',
        canActivate: [permisoRutaGuard('rq_ver')],
        loadComponent: () =>
          import('./features/crm/requerimientos/ficha-requerimiento/ficha-requerimiento.component').then(
            m => m.FichaRequerimientoComponent
          ),
      },
      // ─── Módulo 10 — SSOMA (Sprint 6) ─────────────────────────────────────
      // HU-46 + HU-47 viven en CRM (dueño Comercial / Supervisor Comercial).
      // HU-48, HU-49, HU-50, HU-66, HU-67, HU-70 viven en features/ssoma/ (operativo del Usuario SSOMA).
      // Placeholder hasta que el back entregue endpoints (ver mensaje-back-modulo-10-ssoma.md).
      {
        path: 'crm/ssoma/catalogo-requisitos',
        loadComponent: () =>
          import('./features/crm/catalogo-requisitos-ssoma/lista-catalogo-requisitos-ssoma.component').then(
            m => m.ListaCatalogoRequisitosSsomaComponent
          ),
      },
      {
        path: 'crm/ssoma/matriz',
        loadComponent: () =>
          import('./features/crm/matriz-ssoma/grilla-matriz-ssoma.component').then(
            m => m.GrillaMatrizSsomaComponent
          ),
      },
      {
        path: 'ssoma/bandeja',
        loadComponent: () =>
          import('./features/ssoma/bandeja-ssoma/bandeja-ssoma.component').then(
            m => m.BandejaSsomaComponent
          ),
      },
      // M17 Emisión de Certificados — Jefe de Metrología (Sprint 6, HU-98 a HU-101)
      {
        path: 'metrologia/emision-certificados',
        canActivate: [permisoRutaGuard('emision_certificados')],
        loadComponent: () =>
          import('./features/metrologia/emision-certificados/lista-emision-certificados/lista-emision-certificados.component').then(
            m => m.ListaEmisionCertificadosComponent,
          ),
      },
      // M18 Evaluaciones de Servicio Técnico (Sprint 6, HU-102 a HU-104).
      // El permiso `evaluacion_bandeja` aún no existe en back → ruta sin guard por ahora,
      // mientras armamos los prototipos con mocks. Se agrega el guard cuando Bryan lo entregue.
      {
        path: 'servicio-tecnico/evaluaciones',
        loadComponent: () =>
          import('./features/servicio-tecnico/evaluaciones/lista-evaluaciones/lista-evaluaciones.component').then(
            m => m.ListaEvaluacionesComponent,
          ),
      },
      {
        path: 'servicio-tecnico/evaluaciones/nueva/:idRq',
        loadComponent: () =>
          import('./features/servicio-tecnico/evaluaciones/ficha-registrar-evaluacion/ficha-registrar-evaluacion.component').then(
            m => m.FichaRegistrarEvaluacionComponent,
          ),
      },
      {
        path: 'ssoma/ficha/:idOs',
        loadComponent: () =>
          import('./features/ssoma/ficha-os-ssoma/ficha-os-ssoma.component').then(
            m => m.FichaOsSsomaComponent
          ),
      },
      {
        path: 'ssoma/expedientes-tecnico',
        loadComponent: () =>
          import('./features/ssoma/expedientes-tecnico/lista-expedientes-tecnico.component').then(
            m => m.ListaExpedientesTecnicoComponent
          ),
      },
      {
        path: 'ssoma/expedientes-tecnico/:idTecnico',
        loadComponent: () =>
          import('./features/ssoma/expedientes-tecnico/ficha-tecnico-ssoma/ficha-tecnico-ssoma.component').then(
            m => m.FichaTecnicoSsomaComponent
          ),
      },
      {
        path: 'ssoma/expediente-tw',
        loadComponent: () =>
          import('./features/ssoma/expediente-tw/expediente-tw.component').then(
            m => m.ExpedienteTwComponent
          ),
      },
      {
        path: 'ssoma/homologaciones',
        loadComponent: () =>
          import('./features/ssoma/homologaciones/lista-homologaciones.component').then(
            m => m.ListaHomologacionesComponent
          ),
      },
      {
        path: 'ssoma/vencimientos',
        loadComponent: () =>
          import('./features/ssoma/vencimientos/vencimientos-ssoma.component').then(
            m => m.VencimientosSsomaComponent
          ),
      },
      // #4487 — Pólizas SCTR (M10)
      {
        path: 'ssoma/polizas-sctr',
        loadComponent: () =>
          import('./features/ssoma/polizas-sctr/lista-polizas-sctr.component').then(
            m => m.ListaPolizasSctrComponent
          ),
      },
      {
        path: 'ssoma/polizas-sctr/nueva',
        loadComponent: () =>
          import('./features/ssoma/polizas-sctr/ficha-poliza-sctr/ficha-poliza-sctr.component').then(
            m => m.FichaPolizaSctrComponent
          ),
      },
      {
        path: 'ssoma/polizas-sctr/:id',
        loadComponent: () =>
          import('./features/ssoma/polizas-sctr/ficha-poliza-sctr/ficha-poliza-sctr.component').then(
            m => m.FichaPolizaSctrComponent
          ),
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
