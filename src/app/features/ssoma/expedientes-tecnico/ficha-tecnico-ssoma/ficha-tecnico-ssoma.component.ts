import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  AreaResponsableSsoma,
  DocExpediente,
  EventoHistorialTecnico,
  TecnicoDetalle,
  TipoEventoHistorialTecnico,
  labelEstadoDoc,
} from '../../../../core/models/ssoma.model';
import { BreadcrumbComponent } from '../../../../shared/ui/breadcrumb/breadcrumb.component';
import { HeroHeaderComponent } from '../../../../shared/ui/hero-header/hero-header.component';
import { breadcrumbSsoma } from '../../../../core/constants/breadcrumbs';
import { ModalSubirDocTecnicoComponent } from './modal-subir-doc-tecnico/modal-subir-doc-tecnico.component';
import { ModalHistorialDocTecnicoComponent } from './modal-historial-doc-tecnico/modal-historial-doc-tecnico.component';

type TabArea = AreaResponsableSsoma | 'historial';

interface EventoHistorialTec {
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
 * HU-50 — Ficha del expediente del técnico.
 *
 * Perfil + 2 pestañas (SSOMA / Contabilidad) con los documentos agrupados por
 * `areaResponsable`. Lista de clientes × tipo de servicio donde el técnico
 * cumple todos los requisitos personales.
 */
@Component({
  selector: 'app-ficha-tecnico-ssoma',
  imports: [
    DatePipe,
    RouterLink,
    BreadcrumbComponent,
    HeroHeaderComponent,
    ModalSubirDocTecnicoComponent,
    ModalHistorialDocTecnicoComponent,
  ],
  templateUrl: './ficha-tecnico-ssoma.component.html',
  styleUrl: './ficha-tecnico-ssoma.component.scss',
})
export class FichaTecnicoSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);
  private readonly router   = inject(Router);

  readonly idTecnico = input.required<string>();

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly detalle  = signal<TecnicoDetalle | null>(null);

  readonly tabActiva = signal<TabArea>('ssoma');

  readonly breadcrumb = computed(() => breadcrumbSsoma(
    { label: 'Expedientes de Técnicos', ruta: '/ssoma/expedientes-tecnico' },
    this.detalle()?.perfil.nombre ?? `Técnico ${this.idTecnico()}`,
  ));

  readonly docsSsoma        = computed<DocExpediente[]>(() => this.detalle()?.documentos.filter(d => d.areaResponsable === 'ssoma') ?? []);
  readonly docsContabilidad = computed<DocExpediente[]>(() => this.detalle()?.documentos.filter(d => d.areaResponsable === 'contabilidad') ?? []);

  readonly countsPorTab = computed(() => ({
    ssoma:        this.docsSsoma().length,
    contabilidad: this.docsContabilidad().length,
  }));

  readonly docsActivos = computed(() =>
    this.tabActiva() === 'ssoma' ? this.docsSsoma() :
    this.tabActiva() === 'contabilidad' ? this.docsContabilidad() : [],
  );

  // HU-50 · Historial consolidado del expediente (combina las versiones de todos los docs).
  readonly cargandoHistorial    = signal(false);
  readonly historialConsolidado = signal<EventoHistorialTec[]>([]);
  readonly historialCargado     = signal(false);

  // Modales
  readonly modalSubir      = signal<DocExpediente | null>(null);
  readonly modalHistorial  = signal<DocExpediente | null>(null);

  readonly labelEstadoDoc = labelEstadoDoc;

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.detalle.set(await this.ssomaSvc.obtenerTecnico(Number(this.idTecnico())));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el expediente.');
    } finally {
      this.cargando.set(false);
    }
  }

  cambiarTab(tab: TabArea): void {
    this.tabActiva.set(tab);
    if (tab === 'historial' && !this.historialCargado()) {
      void this.cargarHistorialConsolidado();
    }
  }

  /** HU-50 · Historial consolidado — una sola llamada al back. */
  private async cargarHistorialConsolidado(): Promise<void> {
    this.cargandoHistorial.set(true);
    try {
      const idTec = Number(this.idTecnico());
      const eventosApi = await this.ssomaSvc.obtenerHistorialTecnico(idTec);
      const eventos: EventoHistorialTec[] = eventosApi.map(e => ({
        key:       String(e.idEvento),
        fecha:     e.fecha,
        tipo:      e.tipo,
        etiqueta:  this.etiquetaEvento(e.tipo),
        color:     this.colorEvento(e.tipo),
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

  private etiquetaEvento(t: TipoEventoHistorialTecnico): string {
    const m: Record<TipoEventoHistorialTecnico, string> = {
      doc_subido:            'Documento cargado',
      doc_reemplazado:       'Reemplazo',
      solicitud_contabilidad:'Solicitud a Contabilidad',
      doc_vencido:           'Documento vencido',
    };
    return m[t];
  }

  private colorEvento(t: TipoEventoHistorialTecnico): 'verde' | 'azul' | 'rojo' | 'ambar' | 'gris' {
    if (t === 'doc_subido') return 'verde';
    if (t === 'doc_reemplazado') return 'azul';
    if (t === 'doc_vencido') return 'rojo';
    if (t === 'solicitud_contabilidad') return 'ambar';
    return 'gris';
  }

  /** Convierte el valor snake_case del área en una etiqueta legible. */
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

  private iniciales(nombre: string | null | undefined): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }

  volver(): void {
    this.router.navigate(['/ssoma/expedientes-tecnico']);
  }

  abrirSubir(doc: DocExpediente): void {
    this.modalSubir.set(doc);
  }

  cerrarSubir(): void {
    this.modalSubir.set(null);
  }

  async onSubido(): Promise<void> {
    this.modalSubir.set(null);
    await this.cargar();
  }

  abrirHistorial(doc: DocExpediente): void {
    if (doc.idDoc == null) return;
    this.modalHistorial.set(doc);
  }

  cerrarHistorial(): void {
    this.modalHistorial.set(null);
  }

  /**
   * Abre el archivo en una pestaña nueva. Hace fetch con el token, crea blob y lo abre.
   * Reusa el patrón blob+JWT del proyecto para fotos autenticadas.
   */
  async verArchivo(doc: DocExpediente, idVersion?: number): Promise<void> {
    if (doc.idDoc == null) return;
    // El service ya devuelve URL absoluta (incluye environment.apiUrl).
    const url = this.ssomaSvc.urlArchivoDocTecnico(Number(this.idTecnico()), doc.idDoc, idVersion);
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
}
