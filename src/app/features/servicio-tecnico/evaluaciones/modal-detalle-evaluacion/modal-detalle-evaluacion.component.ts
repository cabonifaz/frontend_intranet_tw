import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { TabsComponent, Tab as TabDef } from '../../../../shared/ui/tabs/tabs.component';
import { EvaluacionesService } from '../../../../core/services/evaluaciones.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  DetalleEvaluacion,
  ESTADO_LABEL,
  EventoHistorialEvaluacion,
} from '../../../../core/models/evaluaciones.model';

type Tab = 'resumen' | 'rq' | 'equipos' | 'programacion' | 'informe' | 'documentos' | 'historial';

const ICONO_EVENTO: Record<EventoHistorialEvaluacion, string> = {
  emitida:         'send',
  editada:         'edit',
  reprogramada:    'event_repeat',
  en_ejecucion:    'engineering',
  informe_subido:  'upload_file',
  finalizada:      'task_alt',
  anulada:         'cancel',
};

/**
 * HU-104 — Modal Detalle de Evaluación (7 tabs).
 * Refinamiento 21-dic: la pestaña Programación ahora se alimenta de la propia
 * ficha de registro (fecha + técnicos vienen embebidos en la Evaluación).
 */
@Component({
  selector: 'app-modal-detalle-evaluacion',
  imports: [CommonModule, DatePipe, ModalComponent, ButtonComponent, TabsComponent],
  templateUrl: './modal-detalle-evaluacion.component.html',
  styleUrl: './modal-detalle-evaluacion.component.scss',
})
export class ModalDetalleEvaluacionComponent implements OnInit {
  private readonly svc   = inject(EvaluacionesService);
  private readonly toast = inject(ToastService);

  readonly idEvaluacion = input.required<number>();
  readonly cerrar = output<void>();

  readonly ESTADO_LABEL = ESTADO_LABEL;
  readonly ICONO_EVENTO = ICONO_EVENTO;

  readonly cargando = signal(true);
  readonly error    = signal<string | null>(null);
  readonly detalle  = signal<DetalleEvaluacion | null>(null);

  readonly tab = signal<string>('resumen');

  readonly tabs = computed<TabDef[]>(() => {
    const d = this.detalle();
    return [
      { codigo: 'resumen',      label: 'Resumen' },
      { codigo: 'rq',           label: 'RQ Origen' },
      { codigo: 'equipos',      label: `Equipos (${d?.equipos.length ?? 0})` },
      { codigo: 'programacion', label: 'Programación' },
      { codigo: 'informe',      label: 'Informe' },
      { codigo: 'documentos',   label: `Documentos (${d?.documentos.length ?? 0})` },
      { codigo: 'historial',    label: 'Historial' },
    ];
  });

  readonly subtitulo = computed(() => {
    const d = this.detalle();
    if (!d) return null;
    const partes = [
      d.resumen.cliente,
      d.resumen.comercial ? `Responsable: ${d.resumen.comercial}` : null,
      `Emisión: ${new Date(d.resumen.fechaEmision).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })}`,
    ].filter(Boolean);
    return partes.join(' · ');
  });

  cambiarTab(codigo: string): void { this.tab.set(codigo); }

  async ngOnInit(): Promise<void> {
    try {
      const d = await this.svc.obtenerDetalle(this.idEvaluacion());
      this.detalle.set(d);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo cargar el detalle.');
    } finally {
      this.cargando.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  iniciales(nombre?: string | null): string {
    if (!nombre) return '?';
    const p = nombre.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
  }

  formatearPeso(bytes: number): string {
    if (bytes < 1024)         return `${bytes} B`;
    if (bytes < 1024 * 1024)  return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  varianteEstado(estado: string): string {
    switch (estado) {
      case 'borrador':     return 'default';
      case 'programada':   return 'azul';
      case 'en_ejecucion': return 'morado';
      case 'finalizada':   return 'verde';
      case 'anulada':      return 'default';
      default:             return 'default';
    }
  }

  descargar(nombre: string): void {
    this.toast.info(`Descarga de ${nombre} — placeholder (pendiente storage).`);
  }
}
