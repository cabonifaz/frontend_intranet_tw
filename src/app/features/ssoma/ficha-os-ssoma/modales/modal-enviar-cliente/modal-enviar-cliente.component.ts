import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { PreviewEnvioCliente, RequisitoFichaSsoma } from '../../../../../core/models/ssoma.model';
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
 * de los 3 bloques (Empresa TW + Proyecto + Personal) que exige la celda de la
 * matriz SSOMA, excluyendo los que tienen excepción autorizada. El usuario no
 * selecciona docs: el back arma la lista al enviar y adjunta un link de descarga
 * (ZIP con carpetas Empresa/, Proyecto/, Personal/<técnico>/). Los destinatarios
 * se escriben como chips estilo Gmail. Habilitado solo desde `habilitada_ssoma`
 * o `habilitada_con_excepcion`.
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
  /** #4488 (16-dic): requisitos del bloque "Empresa (TW)" de la ficha. */
  readonly requisitosEmpresa  = input<RequisitoFichaSsoma[]>([]);

  readonly enviado = output<void>();
  readonly cerrado = output<void>();

  // #4488: destinatarios como chips Gmail — texto en edición + lista confirmada.
  readonly destinatarios = signal<string[]>([]);
  readonly entrada       = signal<string>('');
  readonly mensaje       = signal<string>('');

  readonly enviando = signal(false);
  readonly error    = signal('');

  // #4488: lista "detallada" de docs por bloque — solo para listar los requisitos de la ficha
  // con idDoc visible (Proyecto los tiene; Personal y Empresa en general no, porque los docs
  // reales viven por técnico o a nivel corporativo).
  readonly docsProyecto = computed<DocAdjuntable[]>(() =>
    this.filtrarVigentes(this.requisitosProyecto()),
  );

  readonly docsPersonal = computed<DocAdjuntable[]>(() =>
    this.filtrarVigentes(this.requisitosPersonal()),
  );

  readonly docsEmpresa = computed<DocAdjuntable[]>(() =>
    this.filtrarVigentes(this.requisitosEmpresa()),
  );

  private filtrarVigentes(lista: RequisitoFichaSsoma[]): DocAdjuntable[] {
    return lista
      .filter(r => r.idDoc != null && r.estado !== 'observado' && r.estado !== 'faltante')
      .map(r => ({ idDoc: r.idDoc!, nombre: r.nombre, archivo: r.nombreArchivo ?? '' }));
  }

  // #4488 (post-14-dic): el back tiene la cuenta real de archivos desduplicados por bloque
  // (ej. 2 técnicos con la misma SCTR → 1 doc, distinta SCTR → 2 docs). Se consulta al abrir
  // el modal y se usa para los chips del contador.
  readonly preview = signal<PreviewEnvioCliente | null>(null);
  readonly cargandoPreview = signal(false);

  readonly totalEmpresa  = computed(() => this.preview()?.empresa  ?? this.docsEmpresa().length);
  readonly totalProyecto = computed(() => this.preview()?.proyecto ?? this.docsProyecto().length);
  readonly totalPersonal = computed(() => this.preview()?.personal ?? this.docsPersonal().length);

  constructor() {
    effect(() => {
      const id = this.idOs();
      if (!id) return;
      void this.cargarPreview(id);
    });
  }

  private async cargarPreview(idOs: number): Promise<void> {
    this.cargandoPreview.set(true);
    try {
      this.preview.set(await this.ssomaSvc.previewEnvioCliente(idOs));
    } catch {
      this.preview.set(null);   // sin preview el modal cae al conteo legacy
    } finally {
      this.cargandoPreview.set(false);
    }
  }

  // #4488 (16-dic): el back decide los docs reales al enviar. El front no valida
  // cuántos hay — basta con que haya destinatarios válidos.
  readonly puedeEnviar = computed(() => {
    const d = this.destinatarios();
    return d.length > 0 && d.length <= 10;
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
      // #4488: `docsAdjuntos` lo ignora el back (envía todos los vigentes de los 3 bloques
      // que exige la celda, sin excepciones autorizadas). Se manda igual por compat.
      const idsVisibles = [
        ...this.docsEmpresa().map(d => d.idDoc),
        ...this.docsProyecto().map(d => d.idDoc),
        ...this.docsPersonal().map(d => d.idDoc),
      ];
      const resultado = await this.ssomaSvc.enviarCliente(this.idOs(), {
        destinatarios: this.destinatarios().map(email => ({ email })),
        docsAdjuntos: idsVisibles,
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
