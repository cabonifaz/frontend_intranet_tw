import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { EnvioActivoSsoma, RequisitoFichaSsoma } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

/**
 * HU-73 — Registrar la respuesta del cliente a un envío.
 *
 * Dos modos:
 * - `aceptacion`: pasa la OS a `aceptada_cliente` (puede programarse).
 * - `observacion`: devuelve la OS a `pendiente_ssoma`, marca los docs observados.
 */
@Component({
  selector: 'app-modal-respuesta-cliente',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-respuesta-cliente.component.html',
  styleUrl: './modal-respuesta-cliente.component.scss',
})
export class ModalRespuestaClienteComponent {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs      = input.required<number>();
  readonly numeroOs  = input.required<string>();
  readonly tipo      = input.required<'aceptacion' | 'observacion'>();
  readonly envioActivo = input<EnvioActivoSsoma | null>(null);
  readonly requisitosProyecto = input<RequisitoFichaSsoma[]>([]);

  readonly registrada = output<void>();
  readonly cerrado    = output<void>();

  readonly fecha      = signal<string>(new Date().toISOString().substring(0, 10));
  readonly nota       = signal<string>('');
  readonly comentario = signal<string>('');
  readonly docsObservados = signal<Set<number>>(new Set());

  readonly guardando = signal(false);
  readonly error     = signal('');

  readonly docsAdjuntosEnvio = computed(() => {
    const idsEnvio = new Set(this.envioActivo()?.docsAdjuntos ?? []);
    return this.requisitosProyecto()
      .filter(r => r.idDoc != null && idsEnvio.has(r.idDoc))
      .map(r => ({ idDoc: r.idDoc!, nombre: r.nombre, archivo: r.nombreArchivo ?? '' }));
  });

  readonly puedeRegistrar = computed(() => {
    if (!this.fecha()) return false;
    if (this.tipo() === 'observacion') {
      return this.docsObservados().size > 0 || !!this.comentario().trim();
    }
    return true;
  });

  toggleDoc(idDoc: number): void {
    this.docsObservados.update(s => {
      const nueva = new Set(s);
      if (nueva.has(idDoc)) nueva.delete(idDoc); else nueva.add(idDoc);
      return nueva;
    });
  }

  estaMarcado(idDoc: number): boolean { return this.docsObservados().has(idDoc); }

  cerrar(): void { this.cerrado.emit(); }

  async registrar(): Promise<void> {
    if (!this.puedeRegistrar() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      if (this.tipo() === 'aceptacion') {
        await this.ssomaSvc.aceptacionCliente(this.idOs(), {
          fechaAceptacion: this.fecha(),
          nota: this.nota().trim() || null,
        });
        this.toastSvc.exito('Aceptación registrada. La OS pasa a “aceptada por el cliente”.');
      } else {
        await this.ssomaSvc.observacionCliente(this.idOs(), {
          docsObservados:    Array.from(this.docsObservados()),
          comentario:        this.comentario().trim() || null,
          fechaObservacion:  this.fecha(),
        });
        this.toastSvc.exito('Observación registrada. La OS vuelve a “pendiente SSOMA”.');
      }
      this.registrada.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al registrar la respuesta.');
    } finally {
      this.guardando.set(false);
    }
  }

  get titulo(): string {
    return this.tipo() === 'aceptacion' ? 'Aceptación del cliente' : 'Observación del cliente';
  }

  get icono(): string {
    return this.tipo() === 'aceptacion' ? 'check_circle' : 'feedback';
  }

  get colorIcono(): 'verde' | 'ambar' {
    return this.tipo() === 'aceptacion' ? 'verde' : 'ambar';
  }
}
