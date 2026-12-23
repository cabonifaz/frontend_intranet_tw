import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { ToastService } from '../../../../core/services/toast.service';
import { SeguimientoService } from '../../../../core/services/seguimiento.service';
import { PreparacionCierreSeguimiento, DictamenAceptacionIa } from '../../../../core/models/seguimiento.model';

@Component({
  selector: 'app-modal-aceptacion-seguimiento',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-aceptacion-seguimiento.component.html',
  styleUrl: './modal-aceptacion-seguimiento.component.scss',
})
export class ModalAceptacionSeguimientoComponent {
  private readonly svc   = inject(SeguimientoService);
  private readonly toast = inject(ToastService);

  readonly idPropuesta = input.required<number>();
  readonly cerrar      = output<void>();
  readonly confirmado  = output<{ idPropuesta: number; numero: string; razonSocial: string }>();

  readonly cargandoDatos = signal(true);
  readonly datos         = signal<PreparacionCierreSeguimiento | null>(null);
  readonly enviando      = signal(false);

  readonly idTipoAceptacion = signal<number | null>(null);
  readonly idContacto       = signal<number | null>(null);
  readonly fecha            = signal<string>('');
  readonly comentario       = signal<string>('');
  readonly archivos         = signal<File[]>([]);
  readonly arrastrando      = signal(false);

  // #4480 — Validación IA de la evidencia (se dispara al adjuntar).
  readonly validandoIa = signal(false);
  readonly dictamenIa  = signal<DictamenAceptacionIa | null>(null);

  readonly puedeGuardar = computed(() => {
    const basico = this.idTipoAceptacion() !== null
        && !!this.fecha()
        && this.archivos().length > 0;
    if (!basico) return false;
    // Mientras la IA está analizando la evidencia, no permitimos confirmar.
    if (this.validandoIa()) return false;
    // #4516 — el cliente exige que la IA valide SIEMPRE antes de permitir
    // registrar: ya no se permite "sin validar". Solo avanzamos si el dictamen
    // llegó y resultó aprobada; cualquier otro caso (rechazada u omitida) bloquea.
    return this.dictamenIa()?.estado === 'aprobada';
  });

  readonly subtitulo = computed(() => {
    const d = this.datos();
    if (!d) return '';
    return `${d.cabecera.numero} / ${d.cabecera.razonSocial}`;
  });

  constructor() {
    effect(() => {
      const id = this.idPropuesta();
      if (id > 0) void this.cargar(id);
    });
  }

  private async cargar(id: number): Promise<void> {
    this.cargandoDatos.set(true);
    try {
      const d = await this.svc.prepararCierre(id);
      this.datos.set(d);
      if (d.cabecera.fechaServidor) this.fecha.set(d.cabecera.fechaServidor.substring(0, 16));
      if (d.cabecera.idContacto)    this.idContacto.set(d.cabecera.idContacto);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'Error al cargar los datos de cierre.');
    } finally {
      this.cargandoDatos.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }

  // #4516 — formatos aceptados (ampliado): imágenes + archivos de correo
  private static readonly EXT_PERMITIDAS = ['.jpg', '.jpeg', '.png', '.webp', '.eml', '.msg'];
  readonly formatosAceptadosTexto = ModalAceptacionSeguimientoComponent.EXT_PERMITIDAS.join(', ');
  readonly formatosAceptadosAccept = ModalAceptacionSeguimientoComponent.EXT_PERMITIDAS.join(',');

  onArchivosSeleccionados(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (!input.files) return;
    this.recibirArchivos(Array.from(input.files));
    input.value = '';
  }

  // #4516 — Soporte drag & drop (mismo patrón que `registrar-oc`).
  onDragOver(ev: DragEvent): void {
    ev.preventDefault(); ev.stopPropagation();
    this.arrastrando.set(true);
  }
  onDragLeave(ev: DragEvent): void {
    ev.preventDefault(); ev.stopPropagation();
    this.arrastrando.set(false);
  }
  onDrop(ev: DragEvent): void {
    ev.preventDefault(); ev.stopPropagation();
    this.arrastrando.set(false);
    const files = ev.dataTransfer?.files;
    if (!files || files.length === 0) return;
    this.recibirArchivos(Array.from(files));
  }

  private recibirArchivos(nuevos: File[]): void {
    const permitidas = ModalAceptacionSeguimientoComponent.EXT_PERMITIDAS;
    const validos: File[] = [];
    const rechazados: string[] = [];
    for (const f of nuevos) {
      const ext = f.name.toLowerCase().substring(f.name.lastIndexOf('.'));
      if (permitidas.includes(ext)) validos.push(f);
      else                           rechazados.push(f.name);
    }
    if (rechazados.length > 0) {
      this.toast.error(`Formato no permitido: ${rechazados.join(', ')}. Permitidos: ${this.formatosAceptadosTexto}.`);
    }
    if (validos.length === 0) return;
    this.archivos.update(prev => [...prev, ...validos].slice(0, 5));
    void this.revalidarIa();
  }
  quitarArchivo(i: number): void {
    this.archivos.update(prev => prev.filter((_, idx) => idx !== i));
    if (this.archivos().length === 0) this.dictamenIa.set(null);
    else void this.revalidarIa();
  }

  /** #4480 — Dispara /aceptacion/validar cada vez que cambia el set de archivos. */
  private async revalidarIa(): Promise<void> {
    if (this.archivos().length === 0) return;
    this.validandoIa.set(true);
    this.dictamenIa.set(null);
    try {
      const d = await this.svc.validarAceptacion(
        this.idPropuesta(),
        this.archivos(),
        this.idContacto(),
      );
      this.dictamenIa.set(d);
    } catch (e: unknown) {
      // Si la IA no responde, dejamos registrar (modo 'omitida' en el back).
      this.toast.error('No se pudo validar la evidencia con IA. Podés registrar igual.');
    } finally {
      this.validandoIa.set(false);
    }
  }

  formatearMonto(monto: number, simbolo?: string | null): string {
    const s = simbolo ?? 'S/';
    const valor = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(monto);
    return `${s} ${valor}`;
  }

  async guardar(): Promise<void> {
    if (!this.puedeGuardar() || this.enviando()) return;
    this.enviando.set(true);
    try {
      // #4480 — Variante multipart: archivos y datos en una sola petición. El back
      // bloquea con 400 si la IA rechaza (no debería pasar porque el botón ya
      // está deshabilitado en ese caso, pero es doble cinturón).
      await this.svc.aceptarMultipart(
        this.idPropuesta(),
        {
          idTipoAceptacion: this.idTipoAceptacion(),
          idContacto:       this.idContacto(),
          fecha:            this.fecha() || null,
          comentario:       this.comentario() || null,
        },
        this.archivos(),
      );
      this.toast.exito('Aceptación registrada correctamente.');
      const d = this.datos();
      this.confirmado.emit({
        idPropuesta: this.idPropuesta(),
        numero:      d?.cabecera.numero ?? '',
        razonSocial: d?.cabecera.razonSocial ?? '',
      });
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo registrar la aceptación.');
    } finally {
      this.enviando.set(false);
    }
  }
}
