import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { EditorCorreoComponent } from '../../../../shared/ui/editor-correo/editor-correo.component';
import { EmisionCertificadosService } from '../../../../core/services/emision-certificados.service';
import { TextosBaseService } from '../../../../core/services/textos-base.service';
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
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent, EditorCorreoComponent],
  templateUrl: './modal-enviar-certificado.component.html',
  styleUrl: './modal-enviar-certificado.component.scss',
})
export class ModalEnviarCertificadoComponent {
  private readonly svc       = inject(EmisionCertificadosService);
  private readonly textosSvc = inject(TextosBaseService);
  private readonly toast     = inject(ToastService);

  readonly idOm        = input.required<number>();
  readonly modo        = input<ModoEnvio>('uno');
  /** Requerido en modo 'uno'. En modo 'todos' se puede omitir. */
  readonly certificado = input<CertificadoListado | null>(null);
  /** Lista de certificados listos para enviar (modo todos). Solo informativa. */
  readonly certificados = input<CertificadoListado[]>([]);
  /** Correo del contacto de la OM — se pre-carga como destinatario. */
  readonly contactoCorreo = input<string | null>(null);
  // #4512 Fase B — datos de la OM/cliente para sustituir variables del texto base
  // predeterminado categoría `certificado_correo_envio`. Vienen del padre
  // (modal-detalle-om) que ya los tiene cargados.
  readonly numeroOm            = input<string | null>(null);
  readonly clienteRazonSocial  = input<string | null>(null);
  readonly clienteRuc          = input<string | null>(null);

  readonly cerrar  = output<void>();
  /** El clic en el overlay (fuera del modal) debe cerrar también al padre
   *  (modal-detalle-om) en vez de dejarlo visible. Ver patrón de cadena de
   *  modales. "Cerrar" por X o Cancelar sigue reactivando el padre. */
  readonly cerrarTodo = output<void>();
  readonly enviado    = output<EnvioCertificadoRespuesta>();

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
    // #4512 Fase B — si existe texto base predeterminado categoría
    // `certificado_correo_envio`, lo usamos como mensaje precargado con variables
    // sustituidas. Si no existe, el campo queda vacío (plantilla estándar del back).
    void this.cargarTextoBaseMensaje();
  }

  private async cargarTextoBaseMensaje(): Promise<void> {
    try {
      const r = await this.textosSvc.obtenerTextosBase(undefined, 'certificado_correo_envio', 'activo', true, 1, 1);
      const item = r.items?.[0];
      if (!item?.textoClausula) return;
      const cantidad = this.modo() === 'todos' ? this.certificados().length : 1;
      const hoy = new Date();
      const dd = String(hoy.getDate()).padStart(2, '0');
      const mm = String(hoy.getMonth() + 1).padStart(2, '0');
      const vars: Record<string, string> = {
        '{OM}':                   this.numeroOm() ?? '',
        '{Cliente}':              this.clienteRazonSocial() ?? '',
        '{RUC}':                  this.clienteRuc() ?? '',
        '{CantidadCertificados}': String(cantidad),
        '{Fecha}':                `${dd}/${mm}/${hoy.getFullYear()}`,
      };
      const mensaje = item.textoClausula
        .replace(/\{OM\}|\{Cliente\}|\{RUC\}|\{CantidadCertificados\}|\{Fecha\}/g, m => vars[m] ?? m)
        .replace(/\n/g, '<br>');
      this.mensaje.set(mensaje);
    } catch { /* silencioso — cae al comportamiento "plantilla estándar" */ }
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
  onCerrarPorOverlay(): void { this.cerrarTodo.emit(); }
}
