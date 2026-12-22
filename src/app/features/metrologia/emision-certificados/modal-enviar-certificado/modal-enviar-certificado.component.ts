import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { EmisionCertificadosService } from '../../../../core/services/emision-certificados.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  CertificadoListado,
  EnvioCertificadoRespuesta,
} from '../../../../core/models/emision-certificados.model';

export type ModoEnvio = 'uno' | 'todos';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * HU-101 — Modal para enviar certificado(s) al cliente.
 * `uno`    → envía el certificado del equipo pasado en `certificado`.
 * `todos`  → envía todos los certificados subidos de la OM.
 */
@Component({
  selector: 'app-modal-enviar-certificado',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-enviar-certificado.component.html',
  styleUrl: './modal-enviar-certificado.component.scss',
})
export class ModalEnviarCertificadoComponent {
  private readonly svc   = inject(EmisionCertificadosService);
  private readonly toast = inject(ToastService);

  readonly idOm        = input.required<number>();
  readonly modo        = input<ModoEnvio>('uno');
  /** Requerido en modo 'uno'. En modo 'todos' se puede omitir. */
  readonly certificado = input<CertificadoListado | null>(null);
  /** Lista de certificados listos para enviar (modo todos). Solo informativa. */
  readonly certificados = input<CertificadoListado[]>([]);
  /** Correo del contacto de la OM — se pre-carga como destinatario. */
  readonly contactoCorreo = input<string | null>(null);

  readonly cerrar  = output<void>();
  readonly enviado = output<EnvioCertificadoRespuesta>();

  readonly destinatarioActual = signal<string>('');
  readonly destinatarios      = signal<string[]>([]);
  readonly mensaje            = signal<string>('');
  readonly enviando           = signal(false);
  readonly error              = signal<string | null>(null);
  readonly errorEmail         = signal<string | null>(null);

  readonly titulo = computed(() =>
    this.modo() === 'todos' ? 'Enviar todos los certificados' : 'Enviar certificado al cliente',
  );
  readonly subtitulo = computed(() => {
    if (this.modo() === 'todos') {
      return `${this.certificados().length} certificado(s) listos para enviar`;
    }
    const c = this.certificado();
    return c ? `${c.equipo} · ${c.numeroCertificado ?? ''}` : null;
  });

  readonly puedeEnviar = computed(() => !this.enviando() && (this.destinatarios().length > 0 || !!this.contactoCorreo()));

  ngOnInit(): void {
    const correo = this.contactoCorreo();
    if (correo && EMAIL_REGEX.test(correo)) {
      this.destinatarios.set([correo]);
    }
  }

  agregarDestinatario(): void {
    const v = this.destinatarioActual().trim().toLowerCase();
    if (!v) return;
    if (!EMAIL_REGEX.test(v)) {
      this.errorEmail.set('Correo no válido.');
      return;
    }
    if (this.destinatarios().includes(v)) {
      this.errorEmail.set('Ese correo ya está agregado.');
      return;
    }
    this.destinatarios.update(l => [...l, v]);
    this.destinatarioActual.set('');
    this.errorEmail.set(null);
  }

  quitarDestinatario(correo: string): void {
    this.destinatarios.update(l => l.filter(c => c !== correo));
  }

  async confirmar(): Promise<void> {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.error.set(null);
    try {
      const body = {
        destinatarios: this.destinatarios(),
        mensaje:       this.mensaje().trim() || null,
      };
      const res = this.modo() === 'todos'
        ? await this.svc.enviarTodosCertificadosAlCliente(this.idOm(), body)
        : await this.svc.enviarCertificadoAlCliente(this.idOm(), this.certificado()!.idOsEquipo, body);
      this.toast.exito(this.modo() === 'todos'
        ? `Se enviaron ${res.enviados.length} certificado(s) al cliente.`
        : `Certificado enviado a ${res.destinatarios.join(', ')}.`);
      this.enviado.emit(res);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo enviar el correo.');
    } finally {
      this.enviando.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }
}
