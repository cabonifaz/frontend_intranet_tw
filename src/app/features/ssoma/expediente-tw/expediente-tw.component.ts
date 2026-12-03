import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../core/services/ssoma.service';
import { ToastService } from '../../../core/services/toast.service';
import { DocExpediente, labelEstadoDoc } from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import { ModalSubirDocTwComponent } from './modal-subir-doc-tw/modal-subir-doc-tw.component';
import { ModalHistorialDocTwComponent } from './modal-historial-doc-tw/modal-historial-doc-tw.component';
import { ModalImpactoDocTwComponent } from './modal-impacto-doc-tw/modal-impacto-doc-tw.component';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';

/**
 * HU-66 — Expediente TW (institucional).
 *
 * Lista de requisitos de tipo "empresa" con su documento TW (único, el mismo para
 * toda la organización). Mismo patrón visual que la ficha del técnico, pero con
 * botón adicional "Impacto" que muestra a qué clientes/celdas/OS afecta el doc.
 */
@Component({
  selector: 'app-expediente-tw',
  imports: [
    DatePipe,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    ModalSubirDocTwComponent,
    ModalHistorialDocTwComponent,
    ModalImpactoDocTwComponent,
    SsomaTabsNavComponent,
  ],
  templateUrl: './expediente-tw.component.html',
  styleUrl: './expediente-tw.component.scss',
})
export class ExpedienteTwComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly breadcrumb = breadcrumbSsoma('Expediente TW');

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly docs     = signal<DocExpediente[]>([]);

  readonly kpis = computed(() => {
    const d = this.docs();
    return {
      total:     d.length,
      vigentes:  d.filter(x => x.estado === 'vigente').length,
      porVencer: d.filter(x => x.estado === 'por_vencer').length,
      vencidos:  d.filter(x => x.estado === 'vencido').length,
      noCargados: d.filter(x => x.estado === 'no_cargado').length,
    };
  });

  readonly modalSubir      = signal<DocExpediente | null>(null);
  readonly modalHistorial  = signal<DocExpediente | null>(null);
  readonly modalImpacto    = signal<DocExpediente | null>(null);

  readonly labelEstadoDoc = labelEstadoDoc;

  /** "1 año 2 meses" a partir de N días para vencer. */
  textoDiasVigente(dias: number): string {
    if (dias >= 365) {
      const anos = Math.floor(dias / 365);
      const mesesRestantes = Math.floor((dias % 365) / 30);
      const parteAnios = `${anos} año${anos === 1 ? '' : 's'}`;
      return mesesRestantes > 0 ? `${parteAnios} ${mesesRestantes} mes${mesesRestantes === 1 ? '' : 'es'}` : parteAnios;
    }
    if (dias >= 30) {
      const meses = Math.floor(dias / 30);
      return `${meses} mes${meses === 1 ? '' : 'es'}`;
    }
    return `${dias} día${dias === 1 ? '' : 's'}`;
  }

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.docs.set(await this.ssomaSvc.obtenerDocsTw());
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el expediente TW.');
    } finally {
      this.cargando.set(false);
    }
  }

  abrirSubir(doc: DocExpediente): void {
    this.modalSubir.set(doc);
  }

  cerrarSubir(): void { this.modalSubir.set(null); }

  async onSubido(): Promise<void> {
    this.modalSubir.set(null);
    await this.cargar();
  }

  abrirHistorial(doc: DocExpediente): void {
    if (doc.idDoc == null) return;
    this.modalHistorial.set(doc);
  }

  cerrarHistorial(): void { this.modalHistorial.set(null); }

  abrirImpacto(doc: DocExpediente): void {
    if (doc.idDoc == null) return;
    this.modalImpacto.set(doc);
  }

  cerrarImpacto(): void { this.modalImpacto.set(null); }

  async verArchivo(doc: DocExpediente, idVersion?: number): Promise<void> {
    if (doc.idDoc == null) return;
    const url = this.ssomaSvc.urlArchivoDocTw(doc.idDoc, idVersion);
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
