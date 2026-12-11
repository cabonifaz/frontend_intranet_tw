import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../../core/services/ssoma.service';
import {
  HistorialSctrItem,
  PolizaSctrListaItem,
  labelEventoHistorialSctr,
} from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';

/**
 * #4487 — Historial de la póliza SCTR (alta, ediciones, vínculos, anulación).
 */
@Component({
  selector: 'app-modal-historial-poliza-sctr',
  imports: [ModalComponent, DatePipe],
  template: `
    <app-modal
      titulo="Historial de la póliza"
      ancho="md"
      icono="history"
      iconoColor="azul"
      [subtitulo]="subtitulo()"
      (cerrar)="cerrar()"
    >
      @if (cargando()) {
        <div class="hist-loading">
          <span class="material-symbols-outlined spin">progress_activity</span>
          Cargando historial…
        </div>
      } @else if (error()) {
        <div class="modal-error">
          <span class="material-symbols-outlined">error</span>
          {{ error() }}
        </div>
      } @else if (eventos().length === 0) {
        <div class="hist-vacio">
          <span class="material-symbols-outlined">history_toggle_off</span>
          <p>Sin eventos registrados.</p>
        </div>
      } @else {
        <div class="hist-lista">
          @for (ev of eventos(); track ev.idHistorial) {
            <div class="ev">
              <div class="ev__badge ev__badge--{{ ev.evento }}">
                <span class="material-symbols-outlined">{{ iconoEvento(ev.evento) }}</span>
              </div>
              <div class="ev__avatar">{{ iniciales(ev.usuario) }}</div>
              <div class="ev__contenido">
                <div class="ev__linea1">
                  <span class="ev__titulo">{{ labelEvento(ev.evento) }}</span>
                  <span class="ev__fecha">{{ ev.registradoEn | date:'dd/MM/yyyy HH:mm' }}</span>
                </div>
                <div class="ev__linea2">
                  <span class="ev__usuario">{{ ev.usuario ?? 'Sistema' }}</span>
                  @if (ev.detalle) {
                    <span class="ev__detalle">· {{ ev.detalle }}</span>
                  }
                </div>
              </div>
            </div>
          }
        </div>
      }
    </app-modal>
  `,
  styles: [`
    .modal-error { display: flex; align-items: center; gap: 8px;
      padding: 10px 14px; background: #FEF2F2; border: 1px solid #FECACA;
      border-radius: 8px; font-size: 12px; color: #DC2626;
      .material-symbols-outlined { font-size: 16px; }
    }
    .hist-loading { display: flex; align-items: center; gap: 10px;
      padding: 40px 0; color: #64748B; justify-content: center;
      .spin { animation: spin 1s linear infinite; }
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .hist-vacio { display: flex; flex-direction: column; align-items: center;
      gap: 6px; padding: 40px 20px; color: #64748B; text-align: center;
      .material-symbols-outlined { font-size: 48px; color: #94A3B8; }
      p { margin: 0; font-size: 13px; }
    }

    .hist-lista { display: flex; flex-direction: column; gap: 10px; }

    .ev {
      display: grid;
      grid-template-columns: 32px 32px 1fr;
      gap: 12px; align-items: flex-start;
      padding: 10px 12px;
      background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px;

      &__badge {
        width: 32px; height: 32px; border-radius: 999px;
        display: inline-flex; align-items: center; justify-content: center;
        .material-symbols-outlined { font-size: 16px; }

        &--alta                 { background: #ECFDF5; color: #047857; }
        &--edicion              { background: #EFF6FF; color: #1D4ED8; }
        &--documento            { background: #EFF6FF; color: #1D4ED8; }
        &--tecnico_vinculado    { background: #ECFDF5; color: #047857; }
        &--tecnico_desvinculado { background: #FFFBEB; color: #B45309; }
        &--anulacion            { background: #FEF2F2; color: #DC2626; }
      }

      &__avatar {
        width: 32px; height: 32px; border-radius: 999px;
        background: #F1F5F9; color: #475569;
        display: inline-flex; align-items: center; justify-content: center;
        font-size: 11px; font-weight: 700; letter-spacing: 0.3px;
      }

      &__contenido { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
      &__linea1 { display: flex; justify-content: space-between; gap: 10px; }
      &__titulo { font-size: 13px; color: #0F172A; font-weight: 600; }
      &__fecha { font-size: 11px; color: #64748B; }
      &__linea2 { display: flex; gap: 6px; flex-wrap: wrap; font-size: 12px; color: #475569; }
      &__usuario { font-weight: 500; }
      &__detalle { color: #64748B; word-break: break-word; }
    }
  `],
})
export class ModalHistorialPolizaSctrComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly poliza = input.required<PolizaSctrListaItem>();
  readonly cerrado = output<void>();

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly eventos  = signal<HistorialSctrItem[]>([]);

  readonly labelEvento = labelEventoHistorialSctr;

  async ngOnInit(): Promise<void> {
    try {
      this.eventos.set(await this.ssomaSvc.obtenerHistorialPolizaSctr(this.poliza().idSctr));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el historial.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }

  get subtitulo(): () => string {
    return () => {
      const p = this.poliza();
      return p.numeroPoliza ? `${p.proveedor} · ${p.numeroPoliza}` : p.proveedor;
    };
  }

  iconoEvento(e: HistorialSctrItem['evento']): string {
    const map: Record<HistorialSctrItem['evento'], string> = {
      alta:                 'add_circle',
      edicion:              'edit',
      documento:            'description',
      tecnico_vinculado:    'person_add',
      tecnico_desvinculado: 'person_remove',
      anulacion:            'block',
    };
    return map[e] ?? 'info';
  }

  iniciales(nombre: string | null): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }
}
