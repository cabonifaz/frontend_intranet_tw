import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterOutlet } from '@angular/router';
import { PropuestaDraftService } from '../../../../core/services/propuesta-draft.service';
import { PropuestasService } from '../../../../core/services/propuestas.service';
import { PrecotizacionesService } from '../../../../core/services/precotizaciones.service';
import { mapDetalleToDraft, mapDraftToGuardarDto, prellenarDraftDesdePrecotizacion, prellenarDraftDesdeRq } from '../../../../core/services/propuesta-mapper';
import { PASOS_WIZARD, PasoWizard } from '../../../../core/models/propuesta-detalle.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../../shared/ui/breadcrumb/breadcrumb.component';
import { HeroHeaderComponent } from '../../../../shared/ui/hero-header/hero-header.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { ModalBorradorComponent } from '../../../../shared/ui/modal-borrador/modal-borrador.component';
import { ToastService } from '../../../../core/services/toast.service';
import { ModalEnviarVbComponent } from '../modal-enviar-vb/modal-enviar-vb.component';
import { ModalAnularPropuestaComponent } from '../modal-anular-propuesta/modal-anular-propuesta.component';
import { ModalPreviewPdfComponent } from '../modal-preview-pdf/modal-preview-pdf.component';
import { VistoBuenoService } from '../../../../core/services/visto-bueno.service';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-propuesta-wizard',
  imports: [RouterOutlet, RouterLink, DatePipe, BreadcrumbComponent, HeroHeaderComponent, ButtonComponent, ModalBorradorComponent, ModalEnviarVbComponent, ModalAnularPropuestaComponent, ModalPreviewPdfComponent],
  templateUrl: './propuesta-wizard.component.html',
  styleUrl: './propuesta-wizard.component.scss',
})
export class PropuestaWizardComponent implements OnInit {
  private readonly route         = inject(ActivatedRoute);
  private readonly router        = inject(Router);
  private readonly propuestasSvc = inject(PropuestasService);
  private readonly precotSvc     = inject(PrecotizacionesService);
  private readonly toast         = inject(ToastService);
  private readonly destroyRef    = inject(DestroyRef);
  readonly draftSvc              = inject(PropuestaDraftService);

  readonly pasos: PasoWizard[] = PASOS_WIZARD;

  readonly idParam = signal<string>('nueva');
  readonly esNuevo = computed(() => this.idParam() === 'nueva');

  /** Título contextual del header: "Nueva Propuesta Comercial" al crear, o
   *  "Editar Propuesta PC-xxxx-x-xxxx" al editar una versión existente. */
  readonly tituloHeader = computed(() => {
    if (this.esNuevo()) return 'Nueva Propuesta Comercial';
    const d = this.draftSvc.draft();
    return d.codigo ? `Editar Propuesta ${d.codigo}` : 'Editar Propuesta';
  });

  /** Código ficha visible en el header (equivalente a CLI-{año}-NUEVO, USR-..., etc). */
  readonly codigoFicha = computed(() => {
    if (this.esNuevo()) return `PROP-${new Date().getFullYear()}-NUEVA`;
    const d = this.draftSvc.draft();
    return d.codigo || `PROP-ID-${this.idParam()}`;
  });

  /** Subtítulo contextual del header. */
  readonly subtituloHeader = computed(() => {
    const d = this.draftSvc.draft();
    if (this.esNuevo()) {
      return d.codigoRequerimiento
        ? 'Generando documento basado en el requerimiento ' + d.codigoRequerimiento + (d.razonSocial ? ' · ' + d.razonSocial : '')
        : 'Propuesta independiente (sin vínculo a requerimiento)';
    }
    return d.codigoRequerimiento
      ? 'Requerimiento ' + d.codigoRequerimiento + (d.razonSocial ? ' · ' + d.razonSocial : '')
      : (d.razonSocial || 'Propuesta independiente');
  });

  readonly pasoActual    = signal<string>('configuracion');
  readonly guardando     = signal(false);
  readonly cargandoDatos = signal(false);

  readonly bannerCerrado = signal(false);

  // Modal "Restaurar borrador" cuando existe uno previo en localStorage.
  readonly borradorDisponible = signal<{ fechaGuardado: string } | null>(null);
  // Datos pendientes de aplicar si el usuario decide descartar el borrador.
  private pendienteCargarRq: number = 0;

  readonly breadcrumb = computed<BreadcrumbItem[]>(() => [
    { label: 'Inicio', ruta: '/dashboard' },
    { label: 'CRM' },
    { label: 'Propuestas', ruta: '/crm/propuestas' },
    { label: this.esNuevo() ? 'Nueva Propuesta' : `Editar ${this.draftSvc.draft().codigo || this.idParam()}` },
  ]);

  // Banner "Propuesta existente detectada" — se muestra si venimos del flujo
  // de creación desde un RQ que ya tenía una propuesta previa (query param
  // ?versionDe=PROP-002581). En el prototipo aparece siempre arriba.
  readonly propuestaPrevia = signal<{ codigo: string; versionSiguiente: string } | null>(null);

  // HU-60: si venimos del botón "Generar Propuesta" en una Precotización, guardamos
  // id + número para mostrar banner y, al persistir, marcar la precot como convertida.
  readonly origenPrecotizacion = signal<{ id: number; numero: string } | null>(null);

  /** Última corrección pendiente solicitada por el supervisor en VB (null si no hay). */
  readonly correccion = signal<import('../../../../core/models/visto-bueno.model').CorreccionPropuesta | null>(null);
  private readonly vbSvc = inject(VistoBuenoService);

  /** Set de PasoId (rutas del stepper) que tienen área marcada para corregir. */
  readonly pasosConCorreccion = computed<Set<string>>(() => {
    const c = this.correccion();
    if (!c?.areas?.length) return new Set();
    // Los códigos del catálogo (configuracion, forma_pago, suministros_cliente, listado_equipos)
    // usan "_" mientras que los pasos del wizard usan "-". Normalizamos.
    return new Set(c.areas.map(a => a.codigo.replace(/_/g, '-')));
  });

  pasoTieneCorreccion(pasoId: string): boolean { return this.pasosConCorreccion().has(pasoId); }

  async ngOnInit(): Promise<void> {
    this.idParam.set(this.route.snapshot.paramMap.get('id') ?? 'nueva');

    // Setea pasoActual al segmento actual (importante al refrescar la página,
    // sin esto el stepper + sidebar quedan apuntando al paso por defecto).
    const segInicial = this.router.url.split('?')[0].split('/').pop() ?? '';
    const pasoInicial = this.pasos.find(p => p.ruta === segInicial);
    if (pasoInicial) this.pasoActual.set(pasoInicial.id);

    // Observa cambios del child outlet para pintar el stepper activo.
    // Importante: comparar contra el ÚLTIMO segmento del path, no un includes,
    // porque `/propuestas/` contiene `/propuesta` como substring y marcaba
    // mal el paso activo cuando estabas en cualquier otra sección.
    this.router.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const segLast = this.router.url.split('?')[0].split('/').pop() ?? '';
        const paso = this.pasos.find(p => p.ruta === segLast);
        if (paso) this.pasoActual.set(paso.id);
      });

    // Si no hay segmento válido en el path, redirect a configuración
    if (!pasoInicial) {
      this.router.navigate([this.rutaBase(), 'configuracion'], { replaceUrl: true });
    }

    // Fuente de datos del draft según modo:
    //   - Edición: GET /api/crm/propuestas/{id} → mapDetalleToDraft
    //   - Nueva con ?idRequerimiento: GET /api/crm/propuestas/nueva → prellenar
    //   - Nueva sin query: localStorage (continuar borrador en progreso)
    const qp = this.route.snapshot.queryParamMap;
    const idRequerimiento   = Number(qp.get('idRequerimiento') ?? 0);
    const idOrigenPrecot    = Number(qp.get('origenPrecotizacion') ?? 0);
    // Si viene con decisión tomada ya desde el modal anterior (?independiente=1 o ?versionDe=X),
    // no volvemos a mostrar el banner "Propuesta existente detectada".
    const decisionYaTomada = qp.get('independiente') === '1' || !!qp.get('versionDe');

    this.cargandoDatos.set(true);
    try {
      if (!this.esNuevo()) {
        const idProp = Number(this.idParam());
        const [detalle, corr] = await Promise.all([
          this.propuestasSvc.obtenerPropuestaPorId(idProp),
          this.vbSvc.obtenerCorreccion(idProp).catch(() => null),
        ]);
        this.draftSvc.cargarDraft(mapDetalleToDraft(detalle));
        this.correccion.set(corr && corr.estado === 'pendiente' ? corr : null);
        // En modo edición nunca mostramos el banner "Propuesta existente detectada": ya
        // estamos dentro de la versión que el usuario eligió editar, no creando una nueva.
      } else if (idOrigenPrecot > 0) {
        // HU-60: flujo "Nace de Precotización" — precarga cliente/RQ/ítems desde la precot.
        // Además, si la precot tiene RQ vinculado, pedimos los datos del RQ para heredar
        // la condición de pago del cliente y los flags de acreditación (igual que el flujo RQ).
        this.draftSvc.limpiarStorage('nueva');
        const precarga = await this.precotSvc.obtenerPrecargaPropuesta(idOrigenPrecot);
        this.draftSvc.cargarDraft(prellenarDraftDesdePrecotizacion(precarga));
        this.origenPrecotizacion.set({
          id:     precarga.cabecera.idPrecotizacion,
          numero: precarga.cabecera.numero ?? `PCT-${idOrigenPrecot}`,
        });
        const idRqPrecot = precarga.cabecera.idRequerimiento ?? 0;
        if (idRqPrecot > 0) {
          try {
            const datosRq = await this.propuestasSvc.obtenerDatosNueva(idRqPrecot);
            this.draftSvc.actualizar({
              esAcreditacionRq:       !!datosRq.esAcreditacion,
              idAreaRq:               datosRq.idArea ?? null,
              condicionPagoClienteRq: datosRq.condicionPagoCliente ?? null,
              condicionPagoCodigoRq:  datosRq.condicionPagoCodigo ?? null,
            });
          } catch {
            // Si falla, dejamos el draft solo con lo que trajo la precot (no bloquea el flujo).
          }
        }
      } else if (idRequerimiento > 0) {
        // Si el usuario ya decidió (Restaurar/Descartar) en esta sesión del wizard,
        // respetamos la decisión y no volvemos a mostrar el modal.
        const flagResumido = sessionStorage.getItem('tw-propuesta-wizard-resumido');
        const borrador = this.draftSvc.peekBorrador('nueva');
        const esDelMismoRq = borrador?.idRequerimiento === idRequerimiento &&
                             (borrador?.idPropuesta ?? null) === null;

        if (esDelMismoRq) {
          // Observación 9 (31/10): cargar el borrador directamente sin preguntar.
          // Antes había un modal "¿Restaurar o empezar de cero?"; ahora ya no se muestra.
          sessionStorage.removeItem('tw-propuesta-wizard-resumido');
          this.draftSvc.cargarDesdeStorage('nueva');
          this.toast.exito('Se restauró tu último borrador automáticamente.');
        } else {
          // Sin borrador útil → cargar fresco desde el RQ.
          if (borrador) this.draftSvc.limpiarStorage('nueva');
          const datos = await this.propuestasSvc.obtenerDatosNueva(idRequerimiento);
          this.draftSvc.cargarDraft(prellenarDraftDesdeRq(datos));
          // Solo mostrar el banner cuando el usuario no haya pasado por el modal previo
          // (si viene con independiente=1 o versionDe=X, ya tomó la decisión).
          if (datos.propuestaExistente && !decisionYaTomada) {
            this.propuestaPrevia.set({
              codigo:           datos.propuestaExistente.numero,
              versionSiguiente: `v${datos.propuestaExistente.version + 1}`,
            });
          }
        }
      } else {
        this.draftSvc.cargarDesdeStorage(this.idParam());
      }
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'Error al cargar la propuesta.');
      this.draftSvc.cargarDesdeStorage(this.idParam());
    } finally {
      this.cargandoDatos.set(false);
    }
  }

  rutaBase(): string {
    return `/crm/propuestas/${this.idParam()}/${this.esNuevo() ? '' : 'editar'}`.replace(/\/$/, '');
  }

  rutaPaso(paso: PasoWizard): string[] {
    return [this.rutaBase(), paso.ruta];
  }

  esPasoIncluido(paso: PasoWizard): boolean {
    const s = this.draftSvc.draft().seccionesIncluidas;
    const mapa: Record<string, boolean> = {
      configuracion:        s.configuracion,
      propuesta:            s.propuesta,
      opcionales:           s.opcionales,
      detalle:              s.detalle,
      recomendaciones:      s.recomendaciones,
      'forma-pago':         s.formaPago,
      'suministros-cliente': s.suministrosCliente,
      condiciones:          s.condicionesServicio,
      'listado-equipos':    s.listadoEquipos,
    };
    return mapa[paso.id] ?? true;
  }

  // Posición (1-based) del paso activo dentro de las secciones visibles.
  pasoActivoNumero = computed(() => {
    const idx = this.pasosVisibles().findIndex(p => p.id === this.pasoActual());
    return idx >= 0 ? idx + 1 : 1;
  });

  pasosVisibles = computed(() => this.pasos.filter(p => this.esPasoIncluido(p)));

  // Las secciones con tablas multi-columna ocupan todo el ancho (sin sidebar).
  // Las de texto y formularios conservan el sidebar.
  readonly mostrarSidebar = computed(() => {
    const sinSidebar = new Set(['propuesta', 'opcionales', 'listado-equipos']);
    return !sinSidebar.has(this.pasoActual());
  });

  irAnterior(): void {
    // #4512 feedback: Anterior/Siguiente deben navegar sólo entre las secciones
    // incluidas (pasosVisibles), no entre todas. Sin esto, el wizard saltaba a
    // secciones que el usuario había desmarcado en Configuración.
    const visibles = this.pasosVisibles();
    const idx = visibles.findIndex(p => p.id === this.pasoActual());
    if (idx > 0) {
      this.router.navigate([this.rutaBase(), visibles[idx - 1].ruta]);
    } else {
      this.router.navigate(['/crm/propuestas']);
    }
  }

  /** Cancelar: siempre vuelve a la bandeja de propuestas, sin importar el paso actual.
   *  Feedback 2026-11-03: descarta el borrador autoguardado (localStorage) Y
   *  resetea el draft en memoria para que al entrar a "Nueva propuesta" otra
   *  vez el formulario arranque limpio. */
  cancelar(): void {
    const draft = this.draftSvc.draft();
    if (this.esNuevo()) {
      this.draftSvc.limpiarStorage('nueva');
      sessionStorage.removeItem('tw-propuesta-wizard-resumido');
    } else if (draft.idPropuesta != null) {
      this.draftSvc.limpiarStorage(String(draft.idPropuesta));
    }
    this.draftSvc.resetear();
    this.router.navigate(['/crm/propuestas']);
  }

  get esPrimerPaso(): boolean {
    const visibles = this.pasosVisibles();
    return visibles.length > 0 && this.pasoActual() === visibles[0].id;
  }

  irSiguiente(): void {
    const visibles = this.pasosVisibles();
    const idx = visibles.findIndex(p => p.id === this.pasoActual());
    if (idx >= 0 && idx < visibles.length - 1) {
      this.router.navigate([this.rutaBase(), visibles[idx + 1].ruta]);
    }
  }

  /**
   * Persiste el draft completo al back. Comportamiento según modo:
   *  - CREATE  (esNuevo=true)   → "Generar Propuesta": guarda + navega a la bandeja.
   *  - EDIT    (esNuevo=false)  → "Guardar cambios": guarda + se queda en la misma vista.
   */
  private async persistir(): Promise<boolean> {
    const draft = this.draftSvc.draft();
    if (!draft.idRequerimiento) {
      this.toast.error('No se puede guardar: falta vincular un requerimiento.');
      return false;
    }
    this.guardando.set(true);
    try {
      const dto       = mapDraftToGuardarDto(draft);
      const resultado = await this.propuestasSvc.guardarPropuesta(dto);

      // Refrescar draft con los IDs y totales recalculados que devolvió el back
      this.draftSvc.actualizar({
        idPropuesta: resultado.idPropuesta,
        codigo:      resultado.numero,
        version:     `v${resultado.version}`,
      });

      return true;
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'Error al guardar.');
      return false;
    } finally {
      this.guardando.set(false);
    }
  }

  /** Último paso en modo CREATE: guarda la propuesta como borrador y vuelve a la bandeja.
   *  Si la propuesta nace de una Precotización (HU-60), además marca la precot como convertida. */
  async generarPropuesta(): Promise<void> {
    const ok = await this.persistir();
    if (!ok) return;
    const draft  = this.draftSvc.draft();
    const codigo = draft.codigo;
    const origen = this.origenPrecotizacion();

    if (origen && draft.idPropuesta) {
      try {
        await this.precotSvc.convertir(origen.id, { idPropuesta: draft.idPropuesta });
      } catch (e: unknown) {
        this.toast.error(e instanceof Error ? e.message : 'La propuesta se creó, pero no se pudo marcar la precotización como convertida.');
      }
    }

    this.draftSvc.limpiarStorage('nueva');
    this.toast.exito(`Propuesta ${codigo} creada como borrador.`);
    this.router.navigate(['/crm/propuestas']);
  }

  /**
   * El usuario eligió restaurar el borrador. Como los <form> internos de las
   * secciones no se re-patchean automáticamente al cambiar la signal `draft`,
   * forzamos un reload de la página con un flag en sessionStorage para
   * que el wizard cargue el draft sin volver a mostrar el modal.
   */
  restaurarBorrador(): void {
    sessionStorage.setItem('tw-propuesta-wizard-resumido', '1');
    this.borradorDisponible.set(null);
    window.location.reload();
  }

  /**
   * El usuario eligió descartar el borrador: lo borro de localStorage y hago
   * hard reload para que las secciones re-inicialicen con la data fresca del RQ.
   */
  descartarBorrador(): void {
    this.draftSvc.limpiarStorage('nueva');
    this.borradorDisponible.set(null);
    window.location.reload();
  }

  /** Modo EDIT: guarda los cambios y se queda en el mismo paso. */
  async guardarCambios(): Promise<void> {
    const ok = await this.persistir();
    if (ok) this.toast.exito('Cambios guardados.');
  }

  readonly modalEnviarVbAbierto = signal(false);
  readonly modalAnularAbierto   = signal(false);
  readonly modalPreviewPdfAbierto = signal(false);

  /** Feedback 2026-11-04: ahora "Guardar y enviar a VB" primero persiste los cambios
   *  y solo si se guardan correctamente abre el modal de envío. */
  async enviarAVistoBueno(): Promise<void> {
    if (!this.draftSvc.draft().idPropuesta) {
      this.toast.error('Guarda la propuesta antes de enviarla a Visto Bueno.');
      return;
    }
    const ok = await this.persistir();
    if (!ok) return;
    this.modalEnviarVbAbierto.set(true);
  }
  cerrarEnviarVb(): void { this.modalEnviarVbAbierto.set(false); }
  onVbEnviado(): void {
    this.cerrarEnviarVb();
    this.toast.exito('Propuesta enviada a Visto Bueno.');
    this.router.navigate(['/crm/propuestas']);
  }

  abrirAnular(): void {
    if (!this.draftSvc.draft().idPropuesta) {
      this.toast.error('Guarda la propuesta antes de poder anularla.');
      return;
    }
    this.modalAnularAbierto.set(true);
  }
  cerrarAnular(): void { this.modalAnularAbierto.set(false); }
  onAnulada(): void {
    this.cerrarAnular();
    this.toast.exito('Propuesta anulada.');
    this.router.navigate(['/crm/propuestas']);
  }

  verPreviaPdf(): void {
    this.modalPreviewPdfAbierto.set(true);
  }
  cerrarPreviewPdf(): void { this.modalPreviewPdfAbierto.set(false); }

  /** DTO del draft actual (mismo mapeo que "Guardar cambios") para enviar al
   *  endpoint de vista previa. El modal lo envía como body del POST
   *  /propuestas/{id}/pdf-preview para renderizar el PDF sin tocar la BD. */
  draftPreviewDto() {
    return mapDraftToGuardarDto(this.draftSvc.draft());
  }

  formatearMonto(valor: number): string {
    const moneda = this.draftSvc.draft().tipoMoneda || 'USD';
    return new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: moneda,
      currencyDisplay: 'symbol',
      minimumFractionDigits: 2,
    }).format(valor);
  }

  esUltimoPaso(): boolean {
    const visibles = this.pasosVisibles();
    return visibles.length > 0 && this.pasoActual() === visibles[visibles.length - 1].id;
  }
}
