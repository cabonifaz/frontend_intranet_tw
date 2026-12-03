import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { MotivoExcepcion, RequisitoFichaSsoma, TipoRequisitoSsoma } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

interface RequisitoIncumplidoRow {
  idRequisito: number;
  tipo:        TipoRequisitoSsoma;
  nombre:      string;
  marcado:     boolean;
}

/**
 * HU-68 — Autorizar excepción SSOMA.
 *
 * Solo desde `pendiente_ssoma`. Deja la OS en `habilitada_con_excepcion`.
 * No reemplaza la aceptación del cliente (la OS igual debe enviarse y ser aceptada).
 * Es inmutable (no se edita ni borra).
 */
@Component({
  selector: 'app-modal-excepcion-ssoma',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-excepcion-ssoma.component.html',
  styleUrl: './modal-excepcion-ssoma.component.scss',
})
export class ModalExcepcionSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs       = input.required<number>();
  readonly numeroOs   = input.required<string>();
  readonly requisitos = input.required<RequisitoFichaSsoma[]>();

  readonly autorizada = output<void>();
  readonly cerrado    = output<void>();

  readonly cargandoMotivos = signal(true);
  readonly motivos         = signal<MotivoExcepcion[]>([]);

  readonly motivoSel = signal<string>('');
  readonly sustento  = signal<string>('');

  readonly incumplidos = signal<RequisitoIncumplidoRow[]>([]);

  readonly guardando = signal(false);
  readonly error     = signal('');

  readonly puedeAutorizar = computed(() => {
    const s = this.sustento().trim();
    if (!this.motivoSel()) return false;
    if (s.length < 10 || s.length > 2000) return false;
    if (this.incumplidos().filter(r => r.marcado).length === 0) return false;
    return true;
  });

  async ngOnInit(): Promise<void> {
    // Precargar requisitos NO cumplidos como opciones
    this.incumplidos.set(
      this.requisitos()
        .filter(r => !r.cumple)
        .map(r => ({ idRequisito: r.idRequisito, tipo: r.tipo, nombre: r.nombre, marcado: true })),
    );
    try {
      this.motivos.set(await this.ssomaSvc.obtenerMotivosExcepcion());
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar motivos.');
    } finally {
      this.cargandoMotivos.set(false);
    }
  }

  toggle(idRequisito: number): void {
    this.incumplidos.update(list => list.map(r =>
      r.idRequisito === idRequisito ? { ...r, marcado: !r.marcado } : r,
    ));
  }

  cerrar(): void { this.cerrado.emit(); }

  async autorizar(): Promise<void> {
    if (!this.puedeAutorizar() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      await this.ssomaSvc.crearExcepcion(this.idOs(), {
        motivo:   this.motivoSel(),
        sustento: this.sustento().trim(),
        requisitosIncumplidos: this.incumplidos()
          .filter(r => r.marcado)
          .map(r => ({ idRequisito: r.idRequisito, tipo: r.tipo, nombre: r.nombre })),
      });
      this.toastSvc.exito('Excepción autorizada. La OS pasa a “habilitada con excepción”.');
      this.autorizada.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al autorizar la excepción.');
    } finally {
      this.guardando.set(false);
    }
  }
}
