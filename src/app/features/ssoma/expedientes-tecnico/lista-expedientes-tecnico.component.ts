import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { SsomaService } from '../../../core/services/ssoma.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  AreaResponsableSsoma,
  DocExpediente,
  ESTADO_GLOBAL_TECNICO_FILTRO,
  EstadoGlobalTecnico,
  EventoHistorialTecnico,
  TecnicoDetalle,
  TecnicoListaItem,
  TipoEventoHistorialTecnico,
  labelEstadoDoc,
  labelEstadoGlobalTecnico,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';
import { ModalSubirDocTecnicoComponent } from './ficha-tecnico-ssoma/modal-subir-doc-tecnico/modal-subir-doc-tecnico.component';
import { ModalHistorialDocTecnicoComponent } from './ficha-tecnico-ssoma/modal-historial-doc-tecnico/modal-historial-doc-tecnico.component';

type TabDetalle = AreaResponsableSsoma | 'historial';

interface EventoHistorialVista {
  key:       string;
  fecha:     string;
  tipo:      TipoEventoHistorialTecnico;
  etiqueta:  string;
  color:     'verde' | 'azul' | 'rojo' | 'ambar' | 'gris';
  iniciales: string;
  usuario:   string | null;
  resumen:   string | null;
}

/**
 * HU-50 — Vista split-pane de Expedientes de Técnicos.
 *
 * Panel izquierdo: lista de técnicos (cards con avatar + nombre + cargo + conteo docs).
 * Panel derecho: detalle del técnico seleccionado (perfil + 3 tabs: Docs SSOMA /
 * Docs Contabilidad / Historial + "Habilitado para" con pills de clientes).
 */
@Component({
  selector: 'app-lista-expedientes-tecnico',
  imports: [
    FormsModule,
    DatePipe,
    RouterLink,
    HeaderBandejaComponent,
    BarraFiltrosBandejaComponent,
    SsomaTabsNavComponent,
    ModalSubirDocTecnicoComponent,
    ModalHistorialDocTecnicoComponent,
  ],
  templateUrl: './lista-expedientes-tecnico.component.html',
  styleUrl: './lista-expedientes-tecnico.component.scss',
})
export class ListaExpedientesTecnicoComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);
  private readonly router   = inject(Router);

  readonly breadcrumb = breadcrumbSsoma('Expedientes de Técnicos');
  readonly estadoOpciones = ESTADO_GLOBAL_TECNICO_FILTRO;

  // ─── Lista de técnicos ────────────────────────────────────────────────
  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly todos    = signal<TecnicoListaItem[]>([]);

  readonly busqueda     = signal('');
  readonly estadoFiltro = signal<'' | EstadoGlobalTecnico>('');

  readonly filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.estadoFiltro();
    return this.todos().filter(t => {
      if (estado && t.estadoGlobal !== estado) return false;
      if (q) {
        const enNombre = t.nombre.toLowerCase().includes(q);
        const enDni    = (t.numeroDocumento ?? '').toLowerCase().includes(q);
        const enCargo  = (t.cargo ?? '').toLowerCase().includes(q);
        if (!enNombre && !enDni && !enCargo) return false;
      }
      return true;
    });
  });

  readonly totalFiltrados = computed(() => this.filtrados().length);
  readonly totalHabilitados = computed(() =>
    this.todos().filter(t => t.estadoGlobal === 'completo').length,
  );

  // ─── Técnico seleccionado (detalle) ──────────────────────────────────
  readonly idSeleccionado = signal<number | null>(null);
  readonly cargandoDetalle = signal(false);
  readonly detalle = signal<TecnicoDetalle | null>(null);

  readonly tabActiva = signal<TabDetalle>('ssoma');

  readonly docsSsoma        = computed<DocExpediente[]>(() => this.detalle()?.documentos.filter(d => d.areaResponsable === 'ssoma') ?? []);
  readonly docsContabilidad = computed<DocExpediente[]>(() => this.detalle()?.documentos.filter(d => d.areaResponsable === 'contabilidad') ?? []);

  readonly docsActivos = computed(() =>
    this.tabActiva() === 'ssoma' ? this.docsSsoma() :
    this.tabActiva() === 'contabilidad' ? this.docsContabilidad() : [],
  );

  // HU-50 · Historial consolidado del expediente del técnico (una sola llamada al back).
  readonly cargandoHistorial    = signal(false);
  readonly historialConsolidado = signal<EventoHistorialVista[]>([]);
  readonly historialCargado     = signal(false);

  // Modales
  readonly modalSubir      = signal<DocExpediente | null>(null);
  readonly modalHistorial  = signal<DocExpediente | null>(null);

  readonly labelEstadoDoc = labelEstadoDoc;
  readonly labelEstado    = labelEstadoGlobalTecnico;

  constructor() {
    // Al cambiar el técnico seleccionado, carga su detalle.
    effect(() => {
      const id = this.idSeleccionado();
      if (id != null) {
        void this.cargarDetalle(id);
      }
    });
  }

  async ngOnInit(): Promise<void> {
    await this.cargar();
    // Auto-seleccionar el primero si hay técnicos
    const primero = this.filtrados()[0];
    if (primero) this.idSeleccionado.set(primero.idTecnico);
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.todos.set(await this.ssomaSvc.obtenerTecnicos());
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar los técnicos.');
    } finally {
      this.cargando.set(false);
    }
  }

  async cargarDetalle(idTecnico: number): Promise<void> {
    this.cargandoDetalle.set(true);
    // Reinicia historial — se recarga sólo cuando el usuario entra al tab Historial.
    this.historialConsolidado.set([]);
    this.historialCargado.set(false);
    try {
      this.detalle.set(await this.ssomaSvc.obtenerTecnico(idTecnico));
      this.tabActiva.set('ssoma');
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'Error al cargar el detalle.');
      this.detalle.set(null);
    } finally {
      this.cargandoDetalle.set(false);
    }
  }

  seleccionar(t: TecnicoListaItem): void {
    this.idSeleccionado.set(t.idTecnico);
  }

  cambiarTab(t: TabDetalle): void {
    this.tabActiva.set(t);
    if (t === 'historial' && !this.historialCargado()) void this.cargarHistorialConsolidado();
  }

  /** HU-50 · Historial consolidado — una sola llamada al back. */
  private async cargarHistorialConsolidado(): Promise<void> {
    const id = this.idSeleccionado();
    if (id == null) return;
    this.cargandoHistorial.set(true);
    try {
      const eventosApi = await this.ssomaSvc.obtenerHistorialTecnico(id);
      const eventos: EventoHistorialVista[] = eventosApi.map(e => ({
        key:       String(e.idEvento),
        fecha:     e.fecha,
        tipo:      e.tipo,
        etiqueta:  this.etiquetaEventoHist(e.tipo),
        color:     this.colorEventoHist(e.tipo),
        iniciales: this.iniciales(e.usuario),
        usuario:   e.usuario,
        resumen:   e.descripcion,
      }));
      eventos.sort((a, b) => b.fecha.localeCompare(a.fecha));
      this.historialConsolidado.set(eventos);
      this.historialCargado.set(true);
    } finally {
      this.cargandoHistorial.set(false);
    }
  }

  private etiquetaEventoHist(t: TipoEventoHistorialTecnico): string {
    return ({
      doc_subido:             'Documento cargado',
      doc_reemplazado:        'Reemplazo',
      solicitud_contabilidad: 'Solicitud a Contabilidad',
      doc_vencido:            'Documento vencido',
    } as const)[t];
  }

  private colorEventoHist(t: TipoEventoHistorialTecnico): 'verde' | 'azul' | 'rojo' | 'ambar' | 'gris' {
    if (t === 'doc_subido') return 'verde';
    if (t === 'doc_reemplazado') return 'azul';
    if (t === 'doc_vencido') return 'rojo';
    if (t === 'solicitud_contabilidad') return 'ambar';
    return 'gris';
  }

  limpiarFiltros(): void {
    this.estadoFiltro.set('');
    this.busqueda.set('');
  }

  // ─── Modales ──────────────────────────────────────────────────────────
  abrirSubir(doc: DocExpediente): void { this.modalSubir.set(doc); }
  cerrarSubir(): void { this.modalSubir.set(null); }
  abrirHistorial(doc: DocExpediente): void { this.modalHistorial.set(doc); }
  cerrarHistorial(): void { this.modalHistorial.set(null); }

  async onSubido(): Promise<void> {
    this.cerrarSubir();
    const id = this.idSeleccionado();
    if (id != null) await this.cargarDetalle(id);
    await this.cargar();
  }

  async verArchivo(doc: DocExpediente, idVersion?: number): Promise<void> {
    if (doc.idDoc == null) return;
    const id = this.idSeleccionado();
    if (id == null) return;
    const url = this.ssomaSvc.urlArchivoDocTecnico(id, doc.idDoc, idVersion);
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

  tamanoLegible(bytes: number | null | undefined): string {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  formatearArea(area: string | null | undefined): string {
    if (!area) return '—';
    const map: Record<string, string> = {
      servicio_tecnico: 'Servicio Técnico',
      metrologia:       'Metrología',
      operaciones:      'Operaciones',
      ssoma:            'SSOMA',
      contabilidad:     'Contabilidad',
      comercial:        'Comercial',
      administracion:   'Administración',
    };
    return map[area] ?? area.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  iniciales(nombre: string | null | undefined): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }

  /** Para el ratio X/N de docs vigentes. */
  ratioDocs(t: TecnicoListaItem): string {
    return `${t.nVigentes}/${t.nRequeridos || Math.max(1, t.nVigentes + t.nPorVencer + t.nVencidos + t.nFaltantes)}`;
  }
}
