import { Component, OnDestroy, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { RevisionInformesService } from '../../../../core/services/revision-informes.service';
import { NotificacionesRealtimeService } from '../../../../core/services/notificaciones-realtime.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  CabeceraInformeApi, CategoriaHistorial, DetalleInformeApi, EnsayoInformeApi, EventoHistorialApi,
  FotoInformeApi, HistorialInformeApi, MomentoFoto, NivelObservacion, ObservacionInformeApi,
  ObservacionSeguimientoApi, PasoInformeApi, PrioridadRecomendacion, RecomendacionInformeApi,
} from '../../../../core/models/revision-informes-api.model';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { InicialesPipe } from '../../../../shared/pipes/iniciales.pipe';
import { EnViewportDirective } from '../../../../shared/directives/en-viewport.directive';
import { AccionRevisionGasto, ResumenViaticosComponent } from '../../../../shared/ui/resumen-viaticos/resumen-viaticos.component';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { Tab as TabDef, TabsComponent } from '../../../../shared/ui/tabs/tabs.component';
import { viaticosOsAVm } from '../../../../shared/ui/resumen-viaticos/resumen-viaticos.vm';
import { ViaticosOs } from '../../../../core/models/aprobaciones-viaticos-servicio.model';

/**
 * Estado interno de carga de un archivo de evidencia (HU-57).
 * Las URLs blob viven solo en memoria del componente; se revocan al destruir.
 */
type EstadoFoto =
  | { estado: 'pendiente' }
  | { estado: 'cargando' }
  | { estado: 'listo'; url: string; safeUrl: SafeUrl }
  | { estado: 'error' };

type Tab = 'resumen' | 'detalle' | 'descripcion' | 'observaciones' | 'recomendaciones' | 'ensayos' | 'fotos' | 'viaticos' | 'historial';

/**
 * HU-57 — Modal Detalle del Informe Técnico (Módulo 12).
 * 8 tabs: Resumen · Detalle del Servicio · Descripción Complementaria · Observaciones · Recomendaciones ·
 * Ensayos · Fotos · Historial. TODO es SOLO LECTURA (el informe que llegó del móvil es inmutable).
 *
 * Footer según estado:
 *   - pendiente_revision          → "Generar Informe Complementario" (opcional) + "Registrar Revisión"
 *   - revisado                    → solo lectura, sin botones
 *   - revisado_con_complementario → botón "Ver Informe Complementario"
 */
@Component({
  selector: 'app-modal-detalle-informe',
  imports: [CommonModule, FormsModule, ButtonComponent, ModalComponent, InicialesPipe, EnViewportDirective, ResumenViaticosComponent, TabsComponent],
  templateUrl: './modal-detalle-informe.component.html',
  styleUrl: './modal-detalle-informe.component.scss',
})
export class ModalDetalleInformeComponent implements OnInit, OnDestroy {
  private readonly svc       = inject(RevisionInformesService);
  private readonly toast     = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly realtime  = inject(NotificacionesRealtimeService);

  private refrescoSub?: Subscription;
  private idSuscrito: number | null = null;

  readonly idInforme = input.required<number>();

  readonly cerrar                = output<void>();
  /** El supervisor pulsa "Generar Informe Complementario" — pasa el id del informe original. */
  readonly generarComplementario = output<number>();
  /** El supervisor pulsa "Ver Informe Complementario" — pasa el idInformeComplementario. */
  readonly verComplementario     = output<number>();
  readonly revisar               = output<number>();
  /** #4522 — El supervisor pulsa "Editar informe". Pasa el id del informe original. */
  readonly editarInforme         = output<number>();

  readonly cargando = signal(true);
  readonly error    = signal<string | null>(null);
  readonly detalle  = signal<DetalleInformeApi | null>(null);
  readonly tab      = signal<Tab>('resumen');

  // ─── #4522 Visor de versiones ──────────────────────────────────────────
  /** Versión seleccionada en el pill. null = vigente (lo que trae `detalle()`). */
  readonly versionActiva   = signal<1 | 2 | null>(null);
  readonly cargandoVersion = signal(false);
  /** Foto completa de la v1 (foto del técnico). Se cachea tras la primera carga. */
  readonly fotoV1          = signal<Record<string, unknown> | null>(null);

  // ─── Filtros de galería de fotos ────────────────────────────────────────
  readonly filtroMomento = signal<MomentoFoto | 'TODOS'>('TODOS');

  // ─── Carga diferida de blobs de fotos (HU-57) ───────────────────────────
  /** Caché de la miniatura (imagen o cuadro estático del video) por idEvidencia. */
  readonly estadoFotos = signal<Record<number, EstadoFoto>>({});
  /** Caché aparte del MP4 completo para videos en el lightbox (cuadro=false). */
  readonly estadoVideos = signal<Record<number, EstadoFoto>>({});
  /** Límite de descargas en paralelo (Bryan pidió ~4 para no saturar al back con informes de 28 fotos). */
  private readonly MAX_CONCURRENTES = 4;
  private activas = 0;
  private cola: Array<{ idInforme: number; idEvidencia: number; cuadro: boolean }> = [];

  // ─── Visor en grande (lightbox) ─────────────────────────────────────────
  readonly lightbox = signal<FotoInformeApi | null>(null);

  // ─── Historial (tab 8) ──────────────────────────────────────────────────
  readonly categoriaHistorial = signal<CategoriaHistorial>('todos');
  readonly historialCompleto  = signal<HistorialInformeApi | null>(null);
  readonly cargandoHistorial  = signal(false);

  // ─── Viáticos (tab, HU-57 cierre) ──────────────────────────────────────
  readonly viaticos         = signal<ViaticosOs | null>(null);
  /** Observaciones que se registraron durante el servicio en el Seguimiento Operativo. */
  readonly obsSeguimiento   = signal<ObservacionSeguimientoApi[]>([]);

  /** Revisar un gasto (aprobar / observar / rechazar) desde la pestaña Viáticos y Gastos. */
  readonly gastoRevisar        = signal<{ idGasto: number; concepto: string } | null>(null);
  readonly accionRevisarGasto  = signal<AccionRevisionGasto | null>(null);
  readonly comentarioRevisar   = signal('');
  readonly revisandoGasto      = signal(false);

  /** Visor del comprobante del gasto (imagen, dentro de la intranet). */
  readonly comprobanteAbierto  = signal<{ idGasto: number; n: number; nFotos: number } | null>(null);
  readonly comprobanteCargando = signal(false);
  readonly comprobanteError    = signal<string | null>(null);
  readonly comprobanteSafeUrl  = signal<SafeUrl | null>(null);
  private comprobanteUrl: string | null = null;
  readonly cargandoViaticos = signal(false);
  readonly errorViaticos    = signal<string | null>(null);
  readonly viaticosVm       = computed(() => {
    const v = this.viaticos();
    return v ? viaticosOsAVm(v) : null;
  });

  // ─── Derivados ──────────────────────────────────────────────────────────
  readonly cabecera        = computed<CabeceraInformeApi | null>(() => this.detalle()?.cabecera ?? null);
  /** #4522: si el usuario eligió ver v1 en el pill y ya tenemos la foto cacheada,
   *  las secciones editables se muestran con los datos del técnico (readonly).
   *  Si está viendo la vigente (versionActiva null o =versionActual), retornan
   *  lo del detalle como siempre. */
  readonly viendoV1        = computed(() => this.versionActiva() === 1 && !!this.fotoV1());
  readonly procedimiento   = computed<PasoInformeApi[]>(() =>
    this.viendoV1() ? mapearPasos(this.fotoV1()) : (this.detalle()?.procedimiento ?? [])
  );
  readonly ensayos         = computed<EnsayoInformeApi[]>(() =>
    this.viendoV1() ? mapearEnsayos(this.fotoV1()) : (this.detalle()?.ensayos ?? [])
  );
  readonly observaciones   = computed<ObservacionInformeApi[]>(() =>
    this.viendoV1() ? mapearObservaciones(this.fotoV1()) : (this.detalle()?.observaciones ?? [])
  );
  readonly recomendaciones = computed<RecomendacionInformeApi[]>(() =>
    this.viendoV1() ? mapearRecomendaciones(this.fotoV1()) : (this.detalle()?.recomendaciones ?? [])
  );
  readonly fotosTodas      = computed<FotoInformeApi[]>(() => this.detalle()?.fotos ?? []);
  readonly historial       = computed(() => this.detalle()?.historialReciente ?? []);
  /** #4522 — resumen de versiones (null si el back no lo expone todavía). */
  readonly versiones       = computed(() => this.detalle()?.versiones ?? null);
  /** Solo se puede editar si estás viendo la versión vigente y el back lo permite. */
  readonly puedeEditar     = computed(() =>
    !this.viendoV1() && this.versiones()?.puedeEditarOriginal === true
  );
  /** Descripción complementaria: viene del cabecera o del snapshot de v1. */
  readonly descripcionComplementariaVista = computed<string | null>(() => {
    if (this.viendoV1()) {
      const v = this.fotoV1();
      return (v?.['descripcionComplementaria'] as string | null) ?? null;
    }
    return this.cabecera()?.descripcionComplementaria ?? null;
  });

  // ─── Definición de tabs (sin íconos — patrón de propuesta/RQ) ──────────
  readonly tabsDef = computed<TabDef[]>(() => {
    const nObs = this.observaciones().length + this.obsSeguimiento().length;
    const nRec = this.recomendaciones().length;
    const nEns = this.ensayos().length;
    const nFotos = this.fotosTodas().length;
    return [
      { codigo: 'resumen',         label: 'Resumen' },
      { codigo: 'detalle',         label: 'Detalle del Servicio' },
      { codigo: 'descripcion',     label: 'Descripción Complementaria' },
      { codigo: 'observaciones',   label: nObs ? `Observaciones (${nObs})` : 'Observaciones' },
      { codigo: 'recomendaciones', label: nRec ? `Recomendaciones (${nRec})` : 'Recomendaciones' },
      { codigo: 'ensayos',         label: nEns ? `Ensayos (${nEns})` : 'Ensayos' },
      { codigo: 'fotos',           label: nFotos ? `Fotos (${nFotos})` : 'Fotos' },
      { codigo: 'viaticos',        label: 'Viáticos y Gastos' },
      { codigo: 'historial',       label: 'Historial' },
    ];
  });

  readonly fotos = computed<FotoInformeApi[]>(() => {
    const m = this.filtroMomento();
    return m === 'TODOS' ? this.fotosTodas() : this.fotosTodas().filter(f => f.momento === m);
  });

  readonly momentosDisponibles = computed<{ codigo: MomentoFoto | 'TODOS', label: string, n: number }[]>(() => {
    const todas = this.fotosTodas();
    const grupos: Record<MomentoFoto, number> = { ANTES: 0, DURANTE: 0, DESPUES: 0, FALLA: 0, VERIFICACION: 0 };
    for (const f of todas) if (f.momento) grupos[f.momento]++;
    return [
      { codigo: 'TODOS' as const, label: 'Todas',        n: todas.length },
      { codigo: 'ANTES' as const, label: 'Antes',        n: grupos.ANTES },
      { codigo: 'DURANTE' as const, label: 'Durante',    n: grupos.DURANTE },
      { codigo: 'DESPUES' as const, label: 'Después',    n: grupos.DESPUES },
      { codigo: 'FALLA' as const, label: 'Falla',        n: grupos.FALLA },
      { codigo: 'VERIFICACION' as const, label: 'Verif.', n: grupos.VERIFICACION },
    ].filter(g => g.codigo === 'TODOS' || g.n > 0);
  });

  readonly chipEstado = computed(() => {
    const c = this.cabecera();
    if (!c) return 'chip chip--gris';
    switch (c.grupoEstado) {
      case 'pendiente_revision':         return 'chip chip--ambar';
      case 'revisado_con_complementario': return 'chip chip--verde';
      case 'revisado_sin_complementario': return 'chip chip--gris-oscuro';
      default:                            return 'chip chip--gris';
    }
  });

  async ngOnInit(): Promise<void> {
    await this.cargar();
    void this.suscribirRealtime(this.idInforme());
    // Refresco automático cuando alguien revisa este informe o cambia su complementario.
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      const id = this.idInforme();
      if ((s.tipo === 'informe.revisado'
        || s.tipo === 'complementario.creado'
        || s.tipo === 'complementario.guardado'
        || s.tipo === 'complementario.descartado')
        && s.datos.idInforme === id) {
        void this.cargar();
      }
    });
  }

  ngOnDestroy(): void {
    this.refrescoSub?.unsubscribe();
    void this.desuscribirRealtime();
    // Liberamos TODAS las URLs blob creadas para no fugar memoria.
    // Esto cubre: cierre del modal, cambio de informe y destrucción normal del componente.
    for (const e of Object.values(this.estadoFotos())) {
      if (e.estado === 'listo') URL.revokeObjectURL(e.url);
    }
    for (const e of Object.values(this.estadoVideos())) {
      if (e.estado === 'listo') URL.revokeObjectURL(e.url);
    }
    this.estadoFotos.set({});
    this.estadoVideos.set({});
    this.cola = [];
  }

  private async suscribirRealtime(id: number): Promise<void> {
    if (this.idSuscrito === id) return;
    await this.desuscribirRealtime();
    const ok = await this.realtime.suscribirEntidad('informe', id);
    if (ok) this.idSuscrito = id;
  }

  private async desuscribirRealtime(): Promise<void> {
    if (this.idSuscrito !== null) {
      const id = this.idSuscrito;
      this.idSuscrito = null;
      await this.realtime.desuscribirEntidad('informe', id);
    }
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    // #4522: al cargar un informe nuevo (o recargar tras guardar), reseteamos el
    // visor de versiones para que siempre arranque viendo la vigente.
    this.versionActiva.set(null);
    this.fotoV1.set(null);
    try {
      this.detalle.set(await this.svc.obtenerDetalle(this.idInforme()));
      // Dispara en background la carga de viáticos para que el chip del Resumen
      // de Validaciones (y el tab Viáticos) estén listos sin esperar al click.
      void this.cargarViaticos();
      void this.cargarObsSeguimiento();
    } catch (e: unknown) {
      const m = e instanceof Error && e.message ? e.message : 'No se pudo cargar el detalle del informe.';
      this.error.set(m);
      this.toast.error(m);
    } finally {
      this.cargando.set(false);
    }
  }

  cambiarTab(t: Tab): void {
    this.tab.set(t);
    // El historial se carga lazy la primera vez que se abre el tab.
    if (t === 'historial' && !this.historialCompleto()) {
      void this.cargarHistorial();
    }
    // HU-57 · viáticos del informe (modo cierre): lazy load.
    if (t === 'viaticos' && !this.viaticos() && !this.cargandoViaticos()) {
      void this.cargarViaticos();
    }
  }

  async cargarHistorial(): Promise<void> {
    this.cargandoHistorial.set(true);
    try {
      this.historialCompleto.set(await this.svc.obtenerHistorial(this.idInforme(), this.categoriaHistorial()));
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo cargar el historial.');
    } finally {
      this.cargandoHistorial.set(false);
    }
  }

  /** Observaciones del Seguimiento Operativo: se piden en segundo plano; si fallan, la pestaña muestra solo las del informe. */
  async cargarObsSeguimiento(): Promise<void> {
    try {
      this.obsSeguimiento.set(await this.svc.obtenerObservacionesSeguimientoInforme(this.idInforme()));
    } catch {
      this.obsSeguimiento.set([]);
    }
  }

  iconoObsSeguimiento(origen: string): string {
    switch (origen) {
      case 'asistente': return 'support_agent';
      case 'equipo':    return 'precision_manufacturing';
      default:          return 'build';
    }
  }

  abrirRevisarGasto(ev: { idGasto: number; accion: AccionRevisionGasto }): void {
    const g = this.viaticos()?.gastos.find((x) => x.idGasto === ev.idGasto);
    if (!g) return;
    this.gastoRevisar.set({ idGasto: g.idGasto, concepto: g.concepto });
    this.accionRevisarGasto.set(ev.accion);
    this.comentarioRevisar.set('');
  }

  cerrarRevisarGasto(): void {
    if (this.revisandoGasto()) return;
    this.gastoRevisar.set(null);
    this.accionRevisarGasto.set(null);
    this.comentarioRevisar.set('');
  }

  async confirmarRevisarGasto(): Promise<void> {
    const g = this.gastoRevisar();
    const accion = this.accionRevisarGasto();
    if (!g || !accion) return;
    const com = this.comentarioRevisar().trim();
    if ((accion === 'observar' || accion === 'rechazar') && com.length < 1) {
      this.toast.error('El comentario es obligatorio al observar o rechazar.');
      return;
    }
    if (com.length > 500) {
      this.toast.error('El comentario no puede superar 500 caracteres.');
      return;
    }
    this.revisandoGasto.set(true);
    try {
      await this.svc.revisarGastoInforme(this.idInforme(), g.idGasto, { accion, comentario: com || null });
      this.toast.exito('Gasto actualizado.');
      this.cerrarRevisarGasto();
      await this.cargarViaticos();
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo revisar el gasto.');
    } finally {
      this.revisandoGasto.set(false);
    }
  }

  async abrirComprobante(ev: { idGasto: number; n: number }): Promise<void> {
    const g = this.viaticos()?.gastos.find((x) => x.idGasto === ev.idGasto);
    if (!g) return;
    this.cerrarComprobante();
    this.comprobanteAbierto.set({ idGasto: g.idGasto, n: ev.n, nFotos: g.nFotos });
    await this.cargarComprobante(g.idGasto, ev.n);
  }

  async cambiarFotoComprobante(delta: number): Promise<void> {
    const c = this.comprobanteAbierto();
    if (!c) return;
    const n = ((c.n - 1 + delta + c.nFotos) % c.nFotos) + 1;
    this.comprobanteAbierto.set({ ...c, n });
    await this.cargarComprobante(c.idGasto, n);
  }

  private async cargarComprobante(idGasto: number, n: number): Promise<void> {
    if (this.comprobanteUrl) { URL.revokeObjectURL(this.comprobanteUrl); this.comprobanteUrl = null; }
    this.comprobanteSafeUrl.set(null);
    this.comprobanteError.set(null);
    this.comprobanteCargando.set(true);
    try {
      const blob = await this.svc.obtenerComprobanteGastoInforme(this.idInforme(), idGasto, n);
      this.comprobanteUrl = URL.createObjectURL(blob);
      this.comprobanteSafeUrl.set(this.sanitizer.bypassSecurityTrustUrl(this.comprobanteUrl));
    } catch (e: unknown) {
      this.comprobanteError.set(e instanceof Error ? e.message : 'No se pudo cargar el comprobante.');
    } finally {
      this.comprobanteCargando.set(false);
    }
  }

  cerrarComprobante(): void {
    if (this.comprobanteUrl) { URL.revokeObjectURL(this.comprobanteUrl); this.comprobanteUrl = null; }
    this.comprobanteSafeUrl.set(null);
    this.comprobanteError.set(null);
    this.comprobanteCargando.set(false);
    this.comprobanteAbierto.set(null);
  }

  async cargarViaticos(): Promise<void> {
    if (this.cargandoViaticos()) return;
    this.cargandoViaticos.set(true);
    this.errorViaticos.set(null);
    try {
      this.viaticos.set(await this.svc.obtenerViaticosInforme(this.idInforme()));
    } catch (e: unknown) {
      this.errorViaticos.set(e instanceof Error ? e.message : 'No se pudieron cargar los viáticos.');
    } finally {
      this.cargandoViaticos.set(false);
    }
  }

  async cambiarCategoriaHistorial(c: CategoriaHistorial): Promise<void> {
    if (this.categoriaHistorial() === c) return;
    this.categoriaHistorial.set(c);
    await this.cargarHistorial();
  }

  claseCategoriaHistorial(c: CategoriaHistorial | null): string {
    switch (c) {
      case 'edicion':       return 'ev__dot ev__dot--azul';
      case 'precotizacion': return 'ev__dot ev__dot--rojo';
      case 'revision':      return 'ev__dot ev__dot--verde';
      case 'sistema':       return 'ev__dot ev__dot--gris';
      default:              return 'ev__dot';
    }
  }

  readonly eventosHistorial = computed<EventoHistorialApi[]>(() => this.historialCompleto()?.eventos ?? []);
  readonly contadoresHistorial = computed(() => this.historialCompleto()?.contadores);
  cambiarFiltroMomento(m: MomentoFoto | 'TODOS'): void { this.filtroMomento.set(m); }

  // ─── Carga diferida de blobs — API pública del componente ───────────────

  /** Estado del archivo "miniatura" (imagen completa o cuadro estático del video). */
  estadoDe(idEvidencia: number): EstadoFoto {
    return this.estadoFotos()[idEvidencia] ?? { estado: 'pendiente' };
  }

  /** Estado del video MP4 (solo para evidencias donde `esVideo === true`). */
  estadoVideoDe(idEvidencia: number): EstadoFoto {
    return this.estadoVideos()[idEvidencia] ?? { estado: 'pendiente' };
  }

  /** SafeUrl para pintar en <img [src]="..."> cuando la foto ya cargó; null si todavía no. */
  safeUrlFoto(idEvidencia: number): SafeUrl | null {
    const e = this.estadoDe(idEvidencia);
    return e.estado === 'listo' ? e.safeUrl : null;
  }

  /** SafeUrl del MP4 completo para <video [src]="...">. */
  safeUrlVideo(idEvidencia: number): SafeUrl | null {
    const e = this.estadoVideoDe(idEvidencia);
    return e.estado === 'listo' ? e.safeUrl : null;
  }

  /**
   * Solicita el archivo de una evidencia. Idempotente: si ya está cargado/cargando/error, no hace nada.
   * Respeta el semáforo de MAX_CONCURRENTES y encola el resto.
   * Se llama desde (entra) de la directiva appEnViewport en cada tarjeta.
   */
  solicitarFoto(idEvidencia: number, cuadro = true): void {
    const estado = cuadro ? this.estadoDe(idEvidencia).estado : this.estadoVideoDe(idEvidencia).estado;
    if (estado !== 'pendiente') return;
    this.establecerEstado(idEvidencia, { estado: 'cargando' }, cuadro);
    if (this.activas < this.MAX_CONCURRENTES) this.ejecutarDescarga(idEvidencia, cuadro);
    else                                       this.cola.push({ idInforme: this.idInforme(), idEvidencia, cuadro });
  }

  private async ejecutarDescarga(idEvidencia: number, cuadro: boolean): Promise<void> {
    this.activas++;
    try {
      const blob = await this.svc.obtenerArchivoFoto(this.idInforme(), idEvidencia, cuadro);
      const mapa = cuadro ? this.estadoFotos() : this.estadoVideos();
      // Si el componente se destruyó entremedio, el estado ya se limpió: no sobrescribimos.
      if (!(idEvidencia in mapa)) return;
      const url = URL.createObjectURL(blob);
      const safeUrl = this.sanitizer.bypassSecurityTrustUrl(url);
      this.establecerEstado(idEvidencia, { estado: 'listo', url, safeUrl }, cuadro);
    } catch {
      this.establecerEstado(idEvidencia, { estado: 'error' }, cuadro);
    } finally {
      this.activas--;
      const sig = this.cola.shift();
      if (sig) void this.ejecutarDescarga(sig.idEvidencia, sig.cuadro);
    }
  }

  private establecerEstado(idEvidencia: number, nuevo: EstadoFoto, cuadro = true): void {
    const sig = cuadro ? this.estadoFotos : this.estadoVideos;
    sig.update(mapa => ({ ...mapa, [idEvidencia]: nuevo }));
  }

  // ─── Visor en grande (lightbox) ─────────────────────────────────────────

  abrirLightbox(f: FotoInformeApi): void {
    // La miniatura (cuadro=true) ya está pedida o en curso por appEnViewport de la galería.
    // Si es video, además pedimos el MP4 completo (cuadro=false) para <video controls> del visor.
    this.solicitarFoto(f.idEvidencia, true);
    if (f.esVideo) this.solicitarFoto(f.idEvidencia, false);
    this.lightbox.set(f);
  }

  cerrarLightbox(): void { this.lightbox.set(null); }

  onCerrar(): void { this.cerrar.emit(); }

  onGenerarComplementario(): void {
    const c = this.cabecera();
    if (c?.puedeGenerarComplementario) this.generarComplementario.emit(c.idInforme);
  }

  onVerComplementario(): void {
    const c = this.cabecera();
    if (c?.idInformeComplementario != null
        && (c.tieneComplementario || c.accionPrincipal === 'continuar_complementario')) {
      this.verComplementario.emit(c.idInformeComplementario);
    }
  }

  onRegistrarRevision(): void {
    const c = this.cabecera();
    if (c?.puedeRegistrarRevision) this.revisar.emit(c.idInforme);
  }

  /** #4522 — abre la ficha de edición del informe original. */
  onEditarInforme(): void {
    if (!this.puedeEditar()) return;
    const c = this.cabecera();
    if (c) this.editarInforme.emit(c.idInforme);
  }

  descargarPdf(): void {
    const url = this.cabecera()?.urlPdf;
    if (url) window.open(url, '_blank');
    else this.toast.info('Este informe no tiene PDF descargable aún.');
  }

  // ─── Helpers de UI ──────────────────────────────────────────────────────

  claseNivel(n: NivelObservacion | null): string {
    switch (n) {
      case 'critico': return 'chip chip--rojo';
      case 'alto':    return 'chip chip--rojo';
      case 'medio':   return 'chip chip--ambar';
      case 'bajo':    return 'chip chip--azul';
      default:        return 'chip chip--gris';
    }
  }
  labelNivel(n: NivelObservacion | null): string {
    switch (n) {
      case 'critico': return 'Crítico';
      case 'alto':    return 'Alto';
      case 'medio':   return 'Medio';
      case 'bajo':    return 'Bajo';
      default:        return '—';
    }
  }

  clasePrioridad(p: PrioridadRecomendacion | null): string {
    switch (p) {
      case 'alta':  return 'chip chip--rojo';
      case 'media': return 'chip chip--ambar';
      case 'baja':  return 'chip chip--azul';
      default:      return 'chip chip--gris';
    }
  }
  labelPrioridad(p: PrioridadRecomendacion | null): string {
    switch (p) {
      case 'alta':  return 'Alta';
      case 'media': return 'Media';
      case 'baja':  return 'Baja';
      default:      return '—';
    }
  }

  claseResultadoEnsayo(r: 'conforme' | 'no_conforme' | null): string {
    if (r === 'conforme')    return 'chip chip--verde';
    if (r === 'no_conforme') return 'chip chip--rojo';
    return 'chip chip--gris';
  }

  // Resumen de validaciones (semáforos del tab Resumen)
  chipFotos(c: CabeceraInformeApi): { clase: string, label: string } {
    if (c.nFotos === 0) return { clase: 'chip chip--gris', label: 'Sin fotos' };
    const ok = c.nFotosValidas === c.nFotos;
    return { clase: ok ? 'chip chip--verde' : 'chip chip--ambar', label: `${c.nFotosValidas} / ${c.nFotos} subidas` };
  }
  chipEnsayos(c: CabeceraInformeApi): { clase: string, label: string } {
    switch (c.estadoEnsayos) {
      case 'completos':   return { clase: 'chip chip--verde', label: 'Completos' };
      case 'incompletos': return { clase: 'chip chip--ambar', label: `Incompletos (${c.nEnsayosSinResultado} pend.)` };
      default:            return { clase: 'chip chip--gris',  label: 'Sin registro' };
    }
  }
  chipObservaciones(c: CabeceraInformeApi): { clase: string, label: string } {
    return c.nObservaciones === 0
      ? { clase: 'chip chip--gris', label: 'Ninguna' }
      : { clase: 'chip chip--rojo', label: `${c.nObservaciones} detectada${c.nObservaciones === 1 ? '' : 's'}` };
  }
  chipRecomendaciones(c: CabeceraInformeApi): { clase: string, label: string } {
    return c.nRecomendaciones === 0
      ? { clase: 'chip chip--gris', label: 'Ninguna' }
      : { clase: 'chip chip--azul', label: `${c.nRecomendaciones}` };
  }
  chipProcedimiento(c: CabeceraInformeApi): { clase: string, label: string } {
    const pct = c.porcentajeProcedimiento ?? 0;
    if (pct === 100) return { clase: 'chip chip--verde', label: '100% completado' };
    if (pct === 0)   return { clase: 'chip chip--gris',  label: 'Sin registro' };
    return { clase: 'chip chip--ambar', label: `${pct}% completado` };
  }

  /** Chip del Resumen de Validaciones para la fila "Rendición de viáticos" (HU-57). */
  chipViaticos(): { clase: string, label: string } {
    const v = this.viaticos();
    if (!v) return { clase: 'chip chip--gris', label: 'Click para ver' };
    const c = v.cierre;
    if (c && c.estado === 'cerrada') {
      const moneda = v.cabecera.moneda || 'PEN';
      switch (c.tipo) {
        case 'reembolso':  return { clase: 'chip chip--azul',  label: `Cerrada · Reembolso ${moneda} ${c.saldo.toFixed(2)}` };
        case 'devolucion': return { clase: 'chip chip--ambar', label: `Cerrada · Devolución ${moneda} ${Math.abs(c.saldo).toFixed(2)}` };
        case 'cuadrado':   return { clase: 'chip chip--verde', label: 'Cerrada · Cuadrado' };
      }
    }
    const n = v.resumen.nPorRevisar;
    return n > 0
      ? { clase: 'chip chip--ambar', label: `Abierta · ${n} gasto${n === 1 ? '' : 's'} por revisar` }
      : { clase: 'chip chip--ambar', label: 'Abierta' };
  }

  // ─── #4522 Visor de versiones ────────────────────────────────────────────
  /** Cambia el pill entre "Técnico" (v=1) y "Supervisor" (v=2). */
  async verVersion(v: 1 | 2): Promise<void> {
    if (this.cargandoVersion()) return;
    // v2 (vigente) no requiere cargar — se usa el detalle actual.
    if (v === 2) {
      this.versionActiva.set(null);
      return;
    }
    // v1 — si ya está cacheada, cambio directo.
    if (this.fotoV1()) {
      this.versionActiva.set(1);
      return;
    }
    this.cargandoVersion.set(true);
    try {
      const r = await this.svc.obtenerVersiones(this.idInforme(), 1);
      if (r.version?.datos) {
        this.fotoV1.set(r.version.datos as Record<string, unknown>);
        this.versionActiva.set(1);
      } else {
        this.toast.info('No hay versión del técnico disponible.');
      }
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo cargar la versión del técnico.');
    } finally {
      this.cargandoVersion.set(false);
    }
  }
}

// ─── Helpers de mapeo del snapshot de v1 a los shapes del detalle ─────────
// La "foto" del back trae `{id, titulo, detalle, ...}` como el body del PUT;
// los templates leen `idPaso`, `idEnsayo`, etc. — adaptamos acá.

function mapearPasos(foto: Record<string, unknown> | null): PasoInformeApi[] {
  const arr = (foto?.['procedimiento'] as any[]) ?? [];
  return arr.map((p, i) => ({
    idPaso:    (p?.id as number) ?? i,
    orden:     (p?.orden as number) ?? i,
    titulo:    (p?.titulo as string | null) ?? null,
    detalle:   (p?.detalle as string | null) ?? null,
    realizado: (p?.realizado as boolean) ?? true,
    nota:      (p?.nota as string | null) ?? null,
    origen:    'tecnico' as const,
  }));
}

function mapearEnsayos(foto: Record<string, unknown> | null): EnsayoInformeApi[] {
  const arr = (foto?.['ensayos'] as any[]) ?? [];
  return arr.map((e, i) => ({
    idEnsayo:       (e?.id as number) ?? i,
    tipo:           (e?.tipo as 'pesaje' | 'excentricidad' | null) ?? null,
    orden:          (e?.orden as number) ?? i,
    punto:          (e?.punto as string | null) ?? null,
    notaPunto:      (e?.notaPunto as string | null) ?? null,
    carga:          (e?.carga as number | null) ?? null,
    lectura:        (e?.lectura as number | null) ?? null,
    error:          (e?.error as number | null) ?? null,
    tolerancia:     (e?.tolerancia as number | null) ?? null,
    resultado:      (e?.resultado as 'conforme' | 'no_conforme' | null) ?? null,
    resultadoLabel: null,
    origen:         'tecnico',
  }));
}

function mapearObservaciones(foto: Record<string, unknown> | null): ObservacionInformeApi[] {
  const arr = (foto?.['observaciones'] as any[]) ?? [];
  return arr.map((o, i) => ({
    idObservacion:   (o?.id as number) ?? i,
    codigo:          null,
    orden:           (o?.orden as number) ?? i,
    titulo:          (o?.titulo as string | null) ?? null,
    descripcion:     (o?.descripcion as string | null) ?? null,
    ubicacion:       (o?.ubicacion as string | null) ?? null,
    detalleExtra:    (o?.detalleExtra as string | null) ?? null,
    nivelAfectacion: (o?.nivelAfectacion as NivelObservacion | null) ?? null,
    idEvidencia:     (o?.idEvidencia as number | null) ?? null,
    urlFoto:         null,
    origen:          'tecnico',
  }));
}

function mapearRecomendaciones(foto: Record<string, unknown> | null): RecomendacionInformeApi[] {
  const arr = (foto?.['recomendaciones'] as any[]) ?? [];
  return arr.map((r, i) => ({
    idRecomendacion:   (r?.id as number) ?? i,
    codigo:            null,
    orden:             (r?.orden as number) ?? i,
    titulo:            (r?.titulo as string | null) ?? null,
    descripcion:       (r?.descripcion as string | null) ?? null,
    prioridad:         (r?.prioridad as PrioridadRecomendacion | null) ?? null,
    plazo:             (r?.plazo as string | null) ?? null,
    idObservacion:     (r?.idObservacion as number | null) ?? null,
    codigoObservacion: null,
    origen:            'tecnico',
  }));
}
