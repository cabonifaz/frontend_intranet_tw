import { Component, OnDestroy, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { TabsComponent, Tab as TabDef } from '../../../../shared/ui/tabs/tabs.component';
import { EmisionCertificadosService } from '../../../../core/services/emision-certificados.service';
import { NotificacionesRealtimeService } from '../../../../core/services/notificaciones-realtime.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  CertificadoListado,
  CertificadosOmRespuesta,
  CodigoEtapaProceso,
  EnvioCertificadoRespuesta,
  EquipoOm,
  EstadoEquipoOm,
  FotoProceso,
  LecturaCalibracion,
  ProcesoCalibracion,
  ResumenOmCertificados,
  SituacionCertificado,
  SubirCertificadoRespuesta,
  TipoEventoActividadReciente,
} from '../../../../core/models/emision-certificados.model';
import { ModalSubirCertificadoComponent, ModoSubida } from '../modal-subir-certificado/modal-subir-certificado.component';
import { ModalEnviarCertificadoComponent, ModoEnvio } from '../modal-enviar-certificado/modal-enviar-certificado.component';

type Tab = 'resumen' | 'equipos' | 'proceso' | 'certificados';

const ICONO_ETAPA: Record<CodigoEtapaProceso, string> = {
  recepcion:             'inventory_2',
  asignacion:            'tag',
  inicio_calibracion:    'play_circle',
  variables_ambientales: 'thermostat',
  fin_calibracion:       'flag',
  certificado_subido:    'upload_file',
  envio:                 'send',
  entrega:               'handshake',
};

const ICONO_EVENTO: Record<TipoEventoActividadReciente, string> = {
  recepcion:            'inventory_2',
  correlativo_asignado: 'tag',
  inicio_calibracion:   'play_circle',
  ensayos_cerrados:     'check_circle',
  certificado_subido:   'upload_file',
  certificado_enviado:  'send',
};

const LABEL_ESTADO_EQUIPO: Record<EstadoEquipoOm, string> = {
  creado:      'Creado',
  asignado:    'Asignado',
  finalizado:  'Finalizado',
};

type VarianteBadge = 'default' | 'azul' | 'morado' | 'ambar' | 'verde' | 'rojo';

/**
 * HU-99 — Modal Detalle de OM (4 tabs: Resumen, Equipos, Proceso, Certificados).
 * HU-100 vive en el tab Proceso (placeholder en este pase).
 * HU-101 vive en el tab Certificados (placeholder en este pase).
 */
@Component({
  selector: 'app-modal-detalle-om',
  imports: [
    CommonModule, FormsModule, DatePipe,
    ModalComponent, ButtonComponent, TabsComponent,
    ModalSubirCertificadoComponent, ModalEnviarCertificadoComponent,
  ],
  templateUrl: './modal-detalle-om.component.html',
  styleUrl: './modal-detalle-om.component.scss',
})
export class ModalDetalleOmComponent implements OnInit, OnDestroy {
  private readonly svc       = inject(EmisionCertificadosService);
  private readonly toast     = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly realtime  = inject(NotificacionesRealtimeService);

  private idSuscrito: number | null = null;
  private refrescoSub?: Subscription;

  readonly idOm   = input.required<number>();
  readonly cerrar = output<void>();

  readonly ICONO_EVENTO       = ICONO_EVENTO;
  readonly ICONO_ETAPA        = ICONO_ETAPA;
  readonly LABEL_ESTADO_EQUIPO = LABEL_ESTADO_EQUIPO;

  // ── Estado ────────────────────────────────────────────────────────────────
  readonly cargandoResumen = signal(true);
  readonly errorResumen    = signal<string | null>(null);
  readonly resumen         = signal<ResumenOmCertificados | null>(null);

  readonly cargandoEquipos = signal(false);
  readonly errorEquipos    = signal<string | null>(null);
  readonly equipos         = signal<EquipoOm[]>([]);

  // HU-100 Proceso de calibración
  readonly cargandoProceso    = signal(false);
  readonly errorProceso       = signal<string | null>(null);
  readonly proceso            = signal<ProcesoCalibracion | null>(null);
  readonly equipoSeleccionado = signal<EquipoOm | null>(null);
  /** Mapa idFoto → objectURL (SafeUrl) para <img>. Se limpia al destruir. */
  readonly fotosUrls = signal<Record<number, SafeUrl>>({});
  private readonly fotosObjectUrls = new Map<number, string>();

  // HU-101 Certificados
  readonly cargandoCertificados = signal(false);
  readonly errorCertificados    = signal<string | null>(null);
  readonly certificados         = signal<CertificadosOmRespuesta | null>(null);
  readonly filtroSituacion      = signal<SituacionCertificado | 'todos'>('todos');

  // Modales de HU-101
  readonly modalSubirAbierto  = signal(false);
  readonly modoSubida         = signal<ModoSubida>('nuevo');
  readonly certParaSubir      = signal<CertificadoListado | null>(null);

  readonly modalEnviarAbierto = signal(false);
  readonly modoEnvio          = signal<ModoEnvio>('uno');
  readonly certParaEnviar     = signal<CertificadoListado | null>(null);

  readonly tab = signal<string>('resumen');

  // ── Filtros del tab Equipos ───────────────────────────────────────────────
  readonly filtroEstadoEquipo = signal<EstadoEquipoOm | 'todos'>('todos');
  readonly filtroQ            = signal<string>('');

  readonly tabsDef = computed<TabDef[]>(() => {
    const r = this.resumen();
    return [
      { codigo: 'resumen',       label: 'Resumen',                 icono: 'description' },
      { codigo: 'equipos',       label: `Equipos (${r?.kpis.instrumentos ?? 0})`, icono: 'precision_manufacturing' },
      { codigo: 'proceso',       label: 'Proceso de calibración',  icono: 'science' },
      { codigo: 'certificados',  label: `Certificados (${r?.kpis.finalizados ?? 0})`, icono: 'verified' },
    ];
  });

  /** Lista filtrada por chip de situación. */
  readonly certificadosFiltrados = computed<CertificadoListado[]>(() => {
    const lista = this.certificados()?.certificados ?? [];
    const s = this.filtroSituacion();
    if (s === 'todos') return lista;
    return lista.filter(c => c.situacion === s);
  });

  /** Solo los que ya tienen Excel subido (para el botón Enviar todos). */
  readonly certificadosSubidos = computed<CertificadoListado[]>(() =>
    (this.certificados()?.certificados ?? []).filter(c => c.situacion === 'subido'),
  );

  readonly subtitulo = computed(() => {
    const c = this.resumen()?.cabecera;
    if (!c) return null;
    const partes = [c.cliente, c.metrologo ? `Metrólogo: ${c.metrologo}` : null,
                    `Emisión: ${new Date(c.fechaEmision).toLocaleDateString('es-PE')}`];
    return partes.filter(Boolean).join(' · ');
  });

  readonly tituloModal = computed(() => 'Detalle de Orden de Metrología');

  async ngOnInit(): Promise<void> {
    await this.cargarResumen();

    // Realtime — se suscribe a la OM y reacciona a cambios del back (otro usuario
    // sube un certificado, el técnico cierra ensayos en móvil, el back recalcula el avance…).
    const id = this.idOm();
    if (id > 0) {
      const ok = await this.realtime.suscribirEntidad('om', id);
      if (ok) this.idSuscrito = id;
    }
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      if (s.tipo === 'om.avance' && s.datos.idOm === this.idOm()) {
        // Refresca lo mínimo que pueda mostrar números del header/resumen.
        void this.cargarResumen();
        if (this.tab() === 'certificados' && this.certificados()) void this.cargarCertificados();
        if (this.tab() === 'equipos' && this.equipos().length > 0) void this.cargarEquipos();
        return;
      }
      if ((s.tipo === 'certificado.subido' ||
           s.tipo === 'certificado.reemplazado' ||
           s.tipo === 'certificado.enviado' ||
           s.tipo === 'equipo.finalizado') && s.datos.idOm === this.idOm()) {
        void this.cargarResumen();
        if (this.certificados()) void this.cargarCertificados();
        if (this.equipos().length > 0) void this.cargarEquipos();
        // Si tengo abierto el equipo afectado, recargo su proceso.
        const eq = this.equipoSeleccionado();
        if (eq && eq.idOsEquipo === s.datos.idOsEquipo) {
          void this.cargarProceso(eq);
        }
      }
    });
  }

  async cargarResumen(): Promise<void> {
    this.cargandoResumen.set(true);
    this.errorResumen.set(null);
    try {
      const r = await this.svc.obtenerResumenOm(this.idOm());
      this.resumen.set(r);
    } catch (e: unknown) {
      this.errorResumen.set(e instanceof Error ? e.message : 'No se pudo cargar el detalle.');
    } finally {
      this.cargandoResumen.set(false);
    }
  }

  async cargarEquipos(): Promise<void> {
    this.cargandoEquipos.set(true);
    this.errorEquipos.set(null);
    try {
      const estado = this.filtroEstadoEquipo();
      const equipos = await this.svc.obtenerEquiposOm(this.idOm(), {
        estado: estado === 'todos' ? null : estado,
        q:      this.filtroQ().trim() || null,
      });
      this.equipos.set(equipos);
    } catch (e: unknown) {
      this.errorEquipos.set(e instanceof Error ? e.message : 'No se pudieron cargar los equipos.');
    } finally {
      this.cargandoEquipos.set(false);
    }
  }

  cambiarTab(codigo: string): void {
    this.tab.set(codigo);
    if (codigo === 'equipos' && this.equipos().length === 0 && !this.cargandoEquipos()) {
      void this.cargarEquipos();
    }
    if (codigo === 'certificados' && !this.certificados() && !this.cargandoCertificados()) {
      void this.cargarCertificados();
    }
  }

  // ─── HU-101 Certificados ───────────────────────────────────────────────────

  async cargarCertificados(): Promise<void> {
    this.cargandoCertificados.set(true);
    this.errorCertificados.set(null);
    try {
      const r = await this.svc.obtenerCertificadosOm(this.idOm());
      this.certificados.set(r);
    } catch (e: unknown) {
      this.errorCertificados.set(e instanceof Error ? e.message : 'No se pudieron cargar los certificados.');
    } finally {
      this.cargandoCertificados.set(false);
    }
  }

  abrirSubir(cert: CertificadoListado): void {
    this.certParaSubir.set(cert);
    this.modoSubida.set('nuevo');
    this.modalSubirAbierto.set(true);
  }

  abrirReemplazar(cert: CertificadoListado): void {
    this.certParaSubir.set(cert);
    this.modoSubida.set('reemplazo');
    this.modalSubirAbierto.set(true);
  }

  cerrarModalSubir(): void {
    this.modalSubirAbierto.set(false);
    this.certParaSubir.set(null);
  }

  onCertificadoSubido(_res: SubirCertificadoRespuesta): void {
    this.cerrarModalSubir();
    // Refresca todo lo que depende del estado del equipo
    void this.cargarCertificados();
    void this.cargarResumen();
    if (this.equipos().length > 0) void this.cargarEquipos();
  }

  abrirEnviarUno(cert: CertificadoListado): void {
    this.certParaEnviar.set(cert);
    this.modoEnvio.set('uno');
    this.modalEnviarAbierto.set(true);
  }

  abrirEnviarTodos(): void {
    this.certParaEnviar.set(null);
    this.modoEnvio.set('todos');
    this.modalEnviarAbierto.set(true);
  }

  cerrarModalEnviar(): void {
    this.modalEnviarAbierto.set(false);
    this.certParaEnviar.set(null);
  }

  /** Clic fuera del modal hijo (enviar): además de cerrarlo, también cerramos
   *  este modal padre (detalle de OM). Patrón de cadena de modales. */
  cerrarEnviarYSalir(): void {
    this.cerrarModalEnviar();
    this.cerrar.emit();
  }

  /** Oculto mientras hay un modal hijo visible (subir/enviar), para no apilar
   *  overlays. El hijo renderiza su propio overlay oscuro. */
  readonly ocultoPorHijo = computed(() =>
    this.modalEnviarAbierto() || this.modalSubirAbierto()
  );

  onCertificadoEnviado(_res: EnvioCertificadoRespuesta): void {
    this.cerrarModalEnviar();
    void this.cargarCertificados();
    void this.cargarResumen();
  }

  async descargarCertificadoListado(cert: CertificadoListado): Promise<void> {
    try {
      const blob = await this.svc.descargarCertificado(this.idOm(), cert.idOsEquipo);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = cert.nombreArchivo ?? `${cert.numeroCertificado ?? 'certificado'}${this.extensionDesdeBlob(blob)}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo descargar el certificado.');
    }
  }

  /** Infere `.pdf` / `.xlsx` del MIME del blob cuando el back no mandó el nombreArchivo. */
  private extensionDesdeBlob(blob: Blob): string {
    const t = (blob.type ?? '').toLowerCase();
    if (t.includes('pdf')) return '.pdf';
    if (t.includes('spreadsheet') || t.includes('excel')) return '.xlsx';
    return '';
  }

  labelSituacion(s: SituacionCertificado): string {
    switch (s) {
      case 'pendiente':         return 'Pendiente';
      case 'en_calibracion':    return 'En calibración';
      case 'listo_para_subir':  return 'Listo para subir';
      case 'subido':            return 'Subido';
      case 'enviado':           return 'Enviado al cliente';
    }
  }

  varianteSituacion(s: SituacionCertificado): VarianteBadge {
    switch (s) {
      case 'pendiente':         return 'default';
      case 'en_calibracion':    return 'ambar';
      case 'listo_para_subir':  return 'morado';
      case 'subido':            return 'azul';
      case 'enviado':           return 'verde';
    }
  }

  // ── Handlers ──────────────────────────────────────────────────────────────

  onCerrar(): void { this.cerrar.emit(); }

  filtroEstadoCambio(e: EstadoEquipoOm | 'todos'): void {
    this.filtroEstadoEquipo.set(e);
    void this.cargarEquipos();
  }

  aplicarBusquedaEquipos(): void {
    void this.cargarEquipos();
  }

  async verProcesoEquipo(eq: EquipoOm): Promise<void> {
    this.equipoSeleccionado.set(eq);
    this.tab.set('proceso');
    await this.cargarProceso(eq);
  }

  async cargarProceso(eq: EquipoOm): Promise<void> {
    this.cargandoProceso.set(true);
    this.errorProceso.set(null);
    this.proceso.set(null);
    this.limpiarFotosUrls();
    try {
      const p = await this.svc.obtenerProcesoCalibracion(this.idOm(), eq.idOsEquipo);
      this.proceso.set(p);
      // Carga asíncrona de las fotos (no bloquea el render del resto)
      void this.cargarFotos(eq.idOsEquipo, p.fotos);
    } catch (e: unknown) {
      this.errorProceso.set(e instanceof Error ? e.message : 'No se pudo cargar el proceso.');
    } finally {
      this.cargandoProceso.set(false);
    }
  }

  private async cargarFotos(idOsEquipo: number, fotos: FotoProceso[]): Promise<void> {
    for (const f of fotos) {
      try {
        const blob = await this.svc.obtenerFoto(this.idOm(), idOsEquipo, f.origen, f.id);
        const url = URL.createObjectURL(blob);
        this.fotosObjectUrls.set(f.id, url);
        this.fotosUrls.update(m => ({ ...m, [f.id]: this.sanitizer.bypassSecurityTrustUrl(url) }));
      } catch {
        // Silencioso — el visor mostrará el placeholder.
      }
    }
  }

  private limpiarFotosUrls(): void {
    for (const url of this.fotosObjectUrls.values()) URL.revokeObjectURL(url);
    this.fotosObjectUrls.clear();
    this.fotosUrls.set({});
  }

  async descargarCertificado(): Promise<void> {
    const eq = this.equipoSeleccionado();
    const p = this.proceso();
    if (!eq || !p?.urlCertificado) return;
    try {
      const blob = await this.svc.descargarCertificado(this.idOm(), eq.idOsEquipo);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = p.equipo.archivoCertificado ?? `${p.equipo.numeroCertificado ?? 'certificado'}${this.extensionDesdeBlob(blob)}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo descargar el certificado.');
    }
  }

  async ngOnDestroy(): Promise<void> {
    this.refrescoSub?.unsubscribe();
    if (this.idSuscrito !== null) {
      const id = this.idSuscrito;
      this.idSuscrito = null;
      await this.realtime.desuscribirEntidad('om', id);
    }
    this.limpiarFotosUrls();
  }

  // ── Helpers para la plantilla ─────────────────────────────────────────────

  varianteEstadoEquipo(e: EstadoEquipoOm): VarianteBadge {
    switch (e) {
      case 'creado':     return 'ambar';
      case 'asignado':   return 'morado';
      case 'finalizado': return 'verde';
    }
  }

  iniciales(nombre?: string | null): string {
    if (!nombre) return '?';
    const p = nombre.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
  }

  // ─── Helpers HU-100 ──────────────────────────────────────────────────────

  fotosDe(origen: 'recepcion' | 'calibracion'): FotoProceso[] {
    return this.proceso()?.fotos.filter(f => f.origen === origen) ?? [];
  }

  lecturasDe(tipo: 'pesaje' | 'excentricidad'): LecturaCalibracion[] {
    return (this.proceso()?.lecturas ?? []).filter(l => l.tipo === tipo)
      .sort((a, b) => a.orden - b.orden);
  }

  tiposLecturaConData(): Array<'pesaje' | 'excentricidad'> {
    const tipos = new Set((this.proceso()?.lecturas ?? []).map(l => l.tipo));
    return (['pesaje', 'excentricidad'] as const).filter(t => tipos.has(t));
  }

  formatearNum(n: number): string {
    return n.toLocaleString('es-PE', { minimumFractionDigits: 3, maximumFractionDigits: 6 });
  }
}
