import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { EventoTimelineSsoma, labelEventoTimeline } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';

/**
 * HU-71 — Timeline / historial de la OS SSOMA.
 *
 * Fuente: GET /os/{idOs}/timeline. Eventos solo-insert (no editables ni borrables).
 * El PDF se descarga vía el builder de URL + fetch con Bearer + blob.
 */
@Component({
  selector: 'app-modal-timeline-ssoma',
  imports: [ModalComponent, ButtonComponent, DatePipe],
  templateUrl: './modal-timeline-ssoma.component.html',
  styleUrl: './modal-timeline-ssoma.component.scss',
})
export class ModalTimelineSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs     = input.required<number>();
  readonly numeroOs = input.required<string>();

  readonly cerrado = output<void>();

  readonly cargando   = signal(true);
  readonly error      = signal('');
  readonly eventos    = signal<EventoTimelineSsoma[]>([]);
  readonly cabecera   = signal<{ razonSocial: string; estadoSsoma: string | null } | null>(null);

  readonly exportando = signal(false);

  readonly enriquecidos = computed(() =>
    this.eventos().map(e => ({
      ...e,
      etiqueta:  labelEventoTimeline(e.tipo),
      iniciales: this.iniciales(e.usuario),
      color:     this.colorPorTipo(e.tipo),
    })),
  );

  async ngOnInit(): Promise<void> {
    try {
      const r = await this.ssomaSvc.obtenerTimelineOsSsoma(this.idOs(), { tamano: 500 });
      this.cabecera.set({ razonSocial: r.cabecera.razonSocial, estadoSsoma: r.cabecera.estadoSsoma });
      this.eventos.set(r.eventos);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el timeline.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }

  async exportarPdf(): Promise<void> {
    if (this.exportando()) return;
    this.exportando.set(true);
    const url = this.ssomaSvc.urlTimelinePdf(this.idOs());
    try {
      const token = sessionStorage.getItem('tw_token') ?? '';
      const resp = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `timeline-ssoma-${this.numeroOs()}.pdf`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      this.toastSvc.exito('PDF descargado.');
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo exportar el PDF.');
    } finally {
      this.exportando.set(false);
    }
  }

  private iniciales(nombre: string | null): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }

  private colorPorTipo(t: EventoTimelineSsoma['tipo']): 'verde' | 'rojo' | 'azul' | 'ambar' | 'gris' {
    if (t === 'habilitada_ssoma' || t === 'aceptacion_cliente') return 'verde';
    if (t === 'excepcion_autorizada') return 'ambar';
    if (t === 'observacion_cliente' || t === 'cancelacion_envio' ||
        t === 're_validacion' || t === 're_validacion_matriz' ||
        t === 're_validacion_doc_tecnico' || t === 'vencimiento_doc_tw') return 'rojo';
    if (t === 'enviada_cliente' || t === 'doc_proyecto_subido' || t === 'doc_proyecto_reemplazado') return 'azul';
    return 'gris';
  }
}
