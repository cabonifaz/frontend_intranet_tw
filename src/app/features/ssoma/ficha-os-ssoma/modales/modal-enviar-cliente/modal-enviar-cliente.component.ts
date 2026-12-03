import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { RequisitoFichaSsoma } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

interface DocProyectoAdjuntable {
  idDoc: number;
  nombre: string;
  archivo: string;
}

interface DestinatarioInput {
  email: string;
  nombre: string;
}

/**
 * HU-73 — Enviar la OS SSOMA al cliente.
 *
 * Solo desde `habilitada_ssoma` o `habilitada_con_excepcion`. Mensaje opcional,
 * 1–10 destinatarios (con email obligatorio), y 0–N docs de proyecto adjuntos
 * (vigentes, no observados; máx 15 MB entre todos los PDF).
 */
@Component({
  selector: 'app-modal-enviar-cliente',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-enviar-cliente.component.html',
  styleUrl: './modal-enviar-cliente.component.scss',
})
export class ModalEnviarClienteComponent {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs           = input.required<number>();
  readonly numeroOs       = input.required<string>();
  readonly razonSocial    = input.required<string>();
  readonly requisitosProyecto = input<RequisitoFichaSsoma[]>([]);

  readonly enviado = output<void>();
  readonly cerrado = output<void>();

  readonly destinatarios   = signal<DestinatarioInput[]>([{ email: '', nombre: '' }]);
  readonly docsSeleccionados = signal<Set<number>>(new Set());
  readonly mensaje = signal<string>('');

  readonly enviando = signal(false);
  readonly error    = signal('');

  readonly docsAdjuntables = computed<DocProyectoAdjuntable[]>(() =>
    this.requisitosProyecto()
      .filter(r => r.idDoc != null && r.estado !== 'observado' && r.estado !== 'faltante')
      .map(r => ({ idDoc: r.idDoc!, nombre: r.nombre, archivo: r.nombreArchivo ?? '' })),
  );

  readonly puedeEnviar = computed(() => {
    const destinos = this.destinatarios();
    if (destinos.length === 0 || destinos.length > 10) return false;
    return destinos.every(d => d.email.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()));
  });

  agregarDestinatario(): void {
    if (this.destinatarios().length >= 10) return;
    this.destinatarios.update(l => [...l, { email: '', nombre: '' }]);
  }

  quitarDestinatario(idx: number): void {
    this.destinatarios.update(l => l.filter((_, i) => i !== idx));
  }

  actualizarDestinatario(idx: number, campo: 'email' | 'nombre', valor: string): void {
    this.destinatarios.update(l => l.map((d, i) => i === idx ? { ...d, [campo]: valor } : d));
  }

  toggleDoc(idDoc: number): void {
    this.docsSeleccionados.update(s => {
      const nueva = new Set(s);
      if (nueva.has(idDoc)) nueva.delete(idDoc); else nueva.add(idDoc);
      return nueva;
    });
  }

  estaMarcado(idDoc: number): boolean { return this.docsSeleccionados().has(idDoc); }

  cerrar(): void { this.cerrado.emit(); }

  async enviar(): Promise<void> {
    if (!this.puedeEnviar() || this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    try {
      await this.ssomaSvc.enviarCliente(this.idOs(), {
        destinatarios: this.destinatarios().map(d => ({
          email:  d.email.trim(),
          nombre: d.nombre.trim() || undefined,
        })),
        docsAdjuntos: Array.from(this.docsSeleccionados()),
        mensaje:      this.mensaje().trim() || null,
      });
      this.toastSvc.exito('OS enviada al cliente. La OS pasa a “enviada al cliente”.');
      this.enviado.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al enviar al cliente.');
    } finally {
      this.enviando.set(false);
    }
  }
}
