import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { RequisitoFichaSsoma } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

interface DocAdjuntable {
  idDoc: number;
  nombre: string;
  archivo: string;
}

/**
 * HU-73 — Enviar la OS SSOMA al cliente.
 *
 * #4488 (14-dic cliente): se envían automáticamente TODOS los documentos vigentes
 * de los 2 bloques (proyecto + personal). El usuario no selecciona docs. El correo
 * NO adjunta archivos: siempre se envía un link de descarga de la nube para evitar
 * recarga en casillas corporativas. Los destinatarios se escriben como chips estilo
 * Gmail (Enter/coma confirma, click × remueve). Habilitado solo desde
 * `habilitada_ssoma` / `habilitada_con_excepcion` → en ese momento todos los docs
 * ya están vigentes por definición.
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
  /** Requisitos del bloque "Proyecto" de la ficha (HU-49). */
  readonly requisitosProyecto = input<RequisitoFichaSsoma[]>([]);
  /** #4488: requisitos del bloque "Personal" de la ficha (técnicos tentativos). */
  readonly requisitosPersonal = input<RequisitoFichaSsoma[]>([]);

  readonly enviado = output<void>();
  readonly cerrado = output<void>();

  // #4488: destinatarios como chips Gmail — texto en edición + lista confirmada.
  readonly destinatarios = signal<string[]>([]);
  readonly entrada       = signal<string>('');
  readonly mensaje       = signal<string>('');

  readonly enviando = signal(false);
  readonly error    = signal('');

  // #4488: se arman las dos listas desde los requisitos (solo los que ya tienen doc
  // vigente y no observado — en `habilitada_ssoma` todos cumplen esa condición).
  readonly docsProyecto = computed<DocAdjuntable[]>(() =>
    this.filtrarVigentes(this.requisitosProyecto()),
  );

  readonly docsPersonal = computed<DocAdjuntable[]>(() =>
    this.filtrarVigentes(this.requisitosPersonal()),
  );

  readonly totalDocs = computed(() => this.docsProyecto().length + this.docsPersonal().length);

  private filtrarVigentes(lista: RequisitoFichaSsoma[]): DocAdjuntable[] {
    return lista
      .filter(r => r.idDoc != null && r.estado !== 'observado' && r.estado !== 'faltante')
      .map(r => ({ idDoc: r.idDoc!, nombre: r.nombre, archivo: r.nombreArchivo ?? '' }));
  }

  readonly puedeEnviar = computed(() => {
    const d = this.destinatarios();
    return d.length > 0 && d.length <= 10 && this.totalDocs() > 0;
  });

  private readonly rxEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // ─── Chips Gmail ──────────────────────────────────────────────────────

  onEntradaKeydown(ev: KeyboardEvent): void {
    const tecla = ev.key;
    if (tecla === 'Enter' || tecla === ',' || tecla === ';') {
      ev.preventDefault();
      this.confirmarEntrada();
      return;
    }
    if (tecla === 'Backspace' && this.entrada().length === 0 && this.destinatarios().length > 0) {
      this.destinatarios.update(l => l.slice(0, -1));
    }
  }

  onEntradaBlur(): void {
    // Si el usuario deja un email escrito sin confirmar, lo aceptamos al salir.
    if (this.entrada().trim()) this.confirmarEntrada();
  }

  private confirmarEntrada(): void {
    // Soporta pegado masivo "a@x.com, b@x.com".
    const partes = this.entrada()
      .split(/[,;\s]+/)
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    if (partes.length === 0) { this.entrada.set(''); return; }
    const actuales = new Set(this.destinatarios());
    const invalidos: string[] = [];
    for (const p of partes) {
      if (!this.rxEmail.test(p)) { invalidos.push(p); continue; }
      if (actuales.has(p))       { continue; }
      if (actuales.size >= 10)   { break; }
      actuales.add(p);
    }
    this.destinatarios.set([...actuales]);
    if (invalidos.length > 0) {
      this.error.set(`Correo inválido: ${invalidos.join(', ')}`);
    } else {
      this.error.set('');
    }
    this.entrada.set('');
  }

  quitarDestinatario(email: string): void {
    this.destinatarios.update(l => l.filter(e => e !== email));
  }

  // ─── Envío ────────────────────────────────────────────────────────────

  cerrar(): void { this.cerrado.emit(); }

  async enviar(): Promise<void> {
    if (!this.puedeEnviar() || this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    try {
      const idsProyecto = this.docsProyecto().map(d => d.idDoc);
      const idsPersonal = this.docsPersonal().map(d => d.idDoc);
      // #4488: `docsAdjuntos` lo ignora el back (envía todos los vigentes de los 2 bloques).
      // Se manda igual por compat; el back arma el link de descarga en la nube con TTL 30d.
      const resultado = await this.ssomaSvc.enviarCliente(this.idOs(), {
        destinatarios: this.destinatarios().map(email => ({ email })),
        docsAdjuntos: [...idsProyecto, ...idsPersonal],
        mensaje:      this.mensaje().trim() || null,
      });
      const nDocs = resultado.nDocumentos;
      const detalle = nDocs > 0
        ? `Correo enviado con link a ${nDocs} documento${nDocs === 1 ? '' : 's'}.`
        : 'Correo enviado (sin documentos adjuntos).';
      this.toastSvc.exito('OS enviada al cliente. ' + detalle);
      this.enviado.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al enviar al cliente.');
    } finally {
      this.enviando.set(false);
    }
  }
}
