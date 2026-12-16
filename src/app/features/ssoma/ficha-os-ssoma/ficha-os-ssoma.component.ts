import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { SsomaService } from '../../../core/services/ssoma.service';
import { UsuariosService } from '../../../core/services/usuarios.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  EstadoSsoma,
  FichaSsomaOs,
  MatrizTipoServicio,
  RequisitoFichaSsoma,
  TipoRequisitoSsoma,
  labelEstadoSsoma,
} from '../../../core/models/ssoma.model';
import { UsuarioListaItem } from '../../../core/models/usuarios.model';
import { BreadcrumbComponent } from '../../../shared/ui/breadcrumb/breadcrumb.component';
import { HeroHeaderComponent } from '../../../shared/ui/hero-header/hero-header.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import { ModalExcepcionSsomaComponent } from './modales/modal-excepcion-ssoma/modal-excepcion-ssoma.component';
import { ModalSolicitudContabilidadComponent } from './modales/modal-solicitud-contabilidad/modal-solicitud-contabilidad.component';
import { ModalTimelineSsomaComponent } from './modales/modal-timeline-ssoma/modal-timeline-ssoma.component';
import { ModalEnviarClienteComponent } from './modales/modal-enviar-cliente/modal-enviar-cliente.component';
import { ModalRespuestaClienteComponent } from './modales/modal-respuesta-cliente/modal-respuesta-cliente.component';
import { ModalElegirRespuestaComponent } from './modales/modal-elegir-respuesta/modal-elegir-respuesta.component';
import { ModalDocProyectoComponent } from './modales/modal-doc-proyecto/modal-doc-proyecto.component';
import { ModalDevolverOperacionesComponent } from './modales/modal-devolver-operaciones/modal-devolver-operaciones.component';
import { ModalComponent } from '../../../shared/ui/modal/modal.component';
import { CampoComponent } from '../../../shared/ui/campo/campo.component';

/**
 * HU-49 — Ficha SSOMA de la OS/OM (pantalla completa).
 *
 * Panel de requisitos en 3 secciones (Personal / Proyecto / Empresa). La habilitación
 * es automática: el back pasa a `habilitada_ssoma` cuando las 3 secciones cumplen.
 * Incluye los flujos de HU-68 (excepción), HU-69 (solicitud Contabilidad),
 * HU-71 (timeline), HU-73 (envío al cliente + aceptación / observación / cancelar).
 */
@Component({
  selector: 'app-ficha-os-ssoma',
  imports: [
    FormsModule,
    DatePipe,
    BreadcrumbComponent,
    HeroHeaderComponent,
    ButtonComponent,
    ModalComponent,
    CampoComponent,
    ModalExcepcionSsomaComponent,
    ModalSolicitudContabilidadComponent,
    ModalTimelineSsomaComponent,
    ModalEnviarClienteComponent,
    ModalRespuestaClienteComponent,
    ModalElegirRespuestaComponent,
    ModalDocProyectoComponent,
    ModalDevolverOperacionesComponent,
  ],
  templateUrl: './ficha-os-ssoma.component.html',
  styleUrl: './ficha-os-ssoma.component.scss',
})
export class FichaOsSsomaComponent implements OnInit {
  private readonly ssomaSvc    = inject(SsomaService);
  private readonly usuariosSvc = inject(UsuariosService);
  private readonly toastSvc    = inject(ToastService);
  private readonly router      = inject(Router);

  readonly idOs = input.required<string>();

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly ficha    = signal<FichaSsomaOs | null>(null);

  readonly breadcrumb = computed(() => breadcrumbSsoma(
    { label: 'Bandeja', ruta: '/ssoma/bandeja' },
    this.ficha()?.cabecera.numero ?? `OS ${this.idOs()}`,
  ));

  readonly labelEstadoSsoma = labelEstadoSsoma;

  /** Mapea el estado SSOMA a la variante del badge del hero-header. */
  badgeVariantEstado(e: EstadoSsoma | null): 'verde' | 'ambar-dot' | 'rojo' | 'azul' | 'verde-dot' {
    if (!e) return 'ambar-dot';
    if (e === 'habilitada_ssoma' || e === 'aceptada_cliente') return 'verde';
    if (e === 'habilitada_con_excepcion') return 'ambar-dot';
    if (e === 'enviada_cliente') return 'azul';
    return 'ambar-dot';
  }

  // Secciones agrupadas por tipo
  readonly gruposRequisitos = computed(() => {
    const req = this.ficha()?.requisitos ?? [];
    const porTipo: Record<TipoRequisitoSsoma, RequisitoFichaSsoma[]> = { personal: [], proyecto: [], empresa: [] };
    for (const r of req) porTipo[r.tipo].push(r);
    return [
      { tipo: 'personal' as TipoRequisitoSsoma, titulo: 'Personal', descripcion: 'Documentos de los técnicos', items: porTipo.personal, ok: this.ficha()?.cabecera.personalOk ?? false },
      { tipo: 'proyecto' as TipoRequisitoSsoma, titulo: 'Proyecto', descripcion: 'Documentos por OS',          items: porTipo.proyecto, ok: this.ficha()?.cabecera.proyectoOk ?? false },
      { tipo: 'empresa'  as TipoRequisitoSsoma, titulo: 'Empresa',  descripcion: 'Documentos corporativos TW', items: porTipo.empresa,  ok: this.ficha()?.cabecera.empresaOk ?? false },
    ];
  });

  readonly requisitosProyecto = computed(() =>
    this.ficha()?.requisitos.filter(r => r.tipo === 'proyecto') ?? [],
  );

  // #4488 (16-dic) — El modal enviar-cliente ahora envía los 3 bloques
  // (Empresa TW + Proyecto + Personal) que la matriz exige para la celda.
  readonly requisitosPersonal = computed(() =>
    this.ficha()?.requisitos.filter(r => r.tipo === 'personal') ?? [],
  );

  readonly requisitosEmpresa = computed(() =>
    this.ficha()?.requisitos.filter(r => r.tipo === 'empresa') ?? [],
  );

  readonly tecnicosParaSolicitud = computed(() =>
    (this.ficha()?.tecnicosHabilitados ?? []).map(t => ({ idTecnico: t.idTecnico, nombre: t.nombre })),
  );

  // Modales
  readonly modalExcepcion       = signal(false);
  readonly modalSolicitud       = signal(false);
  readonly modalTimeline        = signal(false);
  readonly modalEnviar          = signal(false);
  readonly modalRespuesta       = signal<'aceptacion' | 'observacion' | null>(null);
  readonly modalElegirRespuesta = signal(false);
  readonly modalDocProyecto     = signal<RequisitoFichaSsoma | null>(null);
  readonly modalAsignarUsuario  = signal(false);
  readonly modalAsignarTipoSrv  = signal(false);
  readonly modalDevolver        = signal(false);   // #14-dic

  // Combos asignar
  readonly usuariosSsoma   = signal<UsuarioListaItem[]>([]);
  readonly tiposServicio   = signal<MatrizTipoServicio[]>([]);
  readonly idUsuarioSel    = signal<number | null>(null);
  readonly idTipoSrvSel    = signal<number | null>(null);
  readonly guardandoAccion = signal(false);
  readonly regenerandoEnlace = signal(false);   // #4488

  // Flags según estado SSOMA
  readonly puedeExcepcion = computed(() => this.ficha()?.cabecera.estadoSsoma === 'pendiente_ssoma');
  readonly puedeEnviar    = computed(() => {
    const e = this.ficha()?.cabecera.estadoSsoma;
    return e === 'habilitada_ssoma' || e === 'habilitada_con_excepcion';
  });
  readonly puedeCancelar  = computed(() => this.ficha()?.cabecera.estadoSsoma === 'enviada_cliente');
  readonly puedeResponder = computed(() => this.ficha()?.cabecera.estadoSsoma === 'enviada_cliente');

  // #14-dic — Técnicos tentativos y acción Devolver a Operaciones.
  readonly tecnicosTentativos = computed(() => this.ficha()?.tecnicosTentativos ?? []);
  readonly tieneTentativoIncumplido = computed(() => this.tecnicosTentativos().some(t => !t.cumple));
  readonly puedeDevolver = computed(() => this.ficha()?.cabecera.estadoSsoma === 'pendiente_ssoma' && this.tecnicosTentativos().length > 0);

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.ficha.set(await this.ssomaSvc.obtenerFichaSsoma(Number(this.idOs())));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar la ficha.');
    } finally {
      this.cargando.set(false);
    }
  }

  volver(): void {
    this.router.navigate(['/ssoma/bandeja']);
  }

  // ─── Asignar usuario ───
  async abrirAsignarUsuario(): Promise<void> {
    this.idUsuarioSel.set(this.ficha()?.cabecera.idUsuarioAsignado ?? null);
    if (this.usuariosSsoma().length === 0) {
      try {
        const r = await this.usuariosSvc.obtenerUsuarios(undefined, undefined, 'Activo', 1, 500);
        this.usuariosSsoma.set(r.items.filter(u => (u.area ?? '').toLowerCase() === 'ssoma'));
      } catch {
        this.toastSvc.error('No se pudieron cargar los usuarios SSOMA.');
        return;
      }
    }
    this.modalAsignarUsuario.set(true);
  }

  async confirmarAsignarUsuario(): Promise<void> {
    if (this.guardandoAccion()) return;
    this.guardandoAccion.set(true);
    try {
      await this.ssomaSvc.asignarUsuarioSsoma(Number(this.idOs()), { idUsuario: this.idUsuarioSel() });
      this.toastSvc.exito('Asignación actualizada.');
      this.modalAsignarUsuario.set(false);
      await this.cargar();
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'Error al asignar.');
    } finally {
      this.guardandoAccion.set(false);
    }
  }

  // ─── Asignar tipo de servicio ───
  async abrirAsignarTipoServicio(): Promise<void> {
    this.idTipoSrvSel.set(this.ficha()?.cabecera.idTipoServicio ?? null);
    if (this.tiposServicio().length === 0) {
      try {
        const m = await this.ssomaSvc.obtenerMatriz();
        this.tiposServicio.set(m.tiposServicio);
      } catch {
        this.toastSvc.error('No se pudieron cargar los tipos de servicio.');
        return;
      }
    }
    this.modalAsignarTipoSrv.set(true);
  }

  async confirmarAsignarTipoServicio(): Promise<void> {
    const id = this.idTipoSrvSel();
    if (!id || this.guardandoAccion()) return;
    this.guardandoAccion.set(true);
    try {
      await this.ssomaSvc.asignarTipoServicioOs(Number(this.idOs()), id);
      this.toastSvc.exito('Tipo de servicio asignado. La OS vuelve a validarse.');
      this.modalAsignarTipoSrv.set(false);
      await this.cargar();
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'Error al asignar tipo de servicio.');
    } finally {
      this.guardandoAccion.set(false);
    }
  }

  // ─── Doc de proyecto ───
  abrirDocProyecto(req: RequisitoFichaSsoma): void {
    this.modalDocProyecto.set(req);
  }

  cerrarDocProyecto(): void { this.modalDocProyecto.set(null); }

  async onDocSubido(): Promise<void> {
    this.modalDocProyecto.set(null);
    await this.cargar();
  }

  // ─── Modales simples ───
  abrirExcepcion(): void { this.modalExcepcion.set(true); }
  cerrarExcepcion(): void { this.modalExcepcion.set(false); }
  async onExcepcionAutorizada(): Promise<void> {
    this.modalExcepcion.set(false);
    await this.cargar();
  }

  abrirSolicitud(): void { this.modalSolicitud.set(true); }
  cerrarSolicitud(): void { this.modalSolicitud.set(false); }
  async onSolicitudEnviada(): Promise<void> {
    this.modalSolicitud.set(false);
    await this.cargar();
  }

  abrirTimeline(): void { this.modalTimeline.set(true); }
  cerrarTimeline(): void { this.modalTimeline.set(false); }

  abrirEnviar(): void { this.modalEnviar.set(true); }
  cerrarEnviar(): void { this.modalEnviar.set(false); }
  async onEnviado(): Promise<void> {
    this.modalEnviar.set(false);
    await this.cargar();
  }

  abrirElegirRespuesta(): void { this.modalElegirRespuesta.set(true); }
  cerrarElegirRespuesta(): void { this.modalElegirRespuesta.set(false); }
  onTipoRespuestaElegido(tipo: 'aceptacion' | 'observacion'): void {
    this.modalElegirRespuesta.set(false);
    this.modalRespuesta.set(tipo);
  }

  cerrarRespuesta(): void { this.modalRespuesta.set(null); }
  async onRespuestaRegistrada(): Promise<void> {
    this.modalRespuesta.set(null);
    await this.cargar();
  }

  // #4488 — Regenerar link de descarga del envío activo.
  async regenerarEnlace(idEnvio: number): Promise<void> {
    if (this.regenerandoEnlace()) return;
    this.regenerandoEnlace.set(true);
    try {
      const r = await this.ssomaSvc.regenerarEnlaceEnvio(Number(this.idOs()), idEnvio);
      const sufijo = r.correoEnviado ? '' : ` ${r.avisoCorreo ?? '(no se pudo reenviar el correo)'}`;
      this.toastSvc.exito('Link regenerado.' + (sufijo ? ' ' + sufijo : ''));
      await this.cargar();
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo regenerar el enlace.');
    } finally {
      this.regenerandoEnlace.set(false);
    }
  }

  // #14-dic — Devolver a Operaciones
  abrirDevolver(): void { this.modalDevolver.set(true); }
  cerrarDevolver(): void { this.modalDevolver.set(false); }
  async onDevuelto(): Promise<void> {
    this.modalDevolver.set(false);
    // Tras devolver, la OS deja de verse en SSOMA (vuelve a Programación).
    this.router.navigate(['/ssoma/bandeja']);
  }

  // ─── Ver archivo (doc de proyecto, blob + JWT) ───
  async verDocProyecto(req: RequisitoFichaSsoma): Promise<void> {
    if (req.idDoc == null) return;
    const url = this.ssomaSvc.urlArchivoDocProyecto(Number(this.idOs()), req.idDoc);
    try {
      const token = sessionStorage.getItem('tw_token') ?? '';
      const resp = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank');
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo abrir el archivo.');
    }
  }
}
