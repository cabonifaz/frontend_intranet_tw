import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { DocExpediente, labelEstadoDoc } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

/**
 * HU-50 — Subir o renovar documento personal del técnico (multipart).
 *
 * Reglas (back):
 * - PDF/PNG/JPG/JPEG/WEBP/HEIC/DOC/DOCX/XLS/XLSX · máx 20 MB.
 * - `fechaEmision` no puede ser futura.
 * - Si el requisito tiene vigencia y no mandas `fechaVencimiento`, el back la calcula
 *   como emisión + vigenciaMeses. Si no mandas ninguna de las dos → 400.
 * - Si ya existe doc para ese requisito, se crea una nueva versión (histórico).
 */
@Component({
  selector: 'app-modal-subir-doc-tecnico',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-subir-doc-tecnico.component.html',
  styleUrl: './modal-subir-doc-tecnico.component.scss',
})
export class ModalSubirDocTecnicoComponent {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idTecnico = input.required<number>();
  readonly doc       = input.required<DocExpediente>();

  readonly subido  = output<void>();
  readonly cerrado = output<void>();

  readonly archivo          = signal<File | null>(null);
  readonly fechaEmision     = signal<string>('');
  readonly fechaVencimiento = signal<string>('');
  readonly motivo           = signal<string>('');
  readonly subiendo         = signal(false);
  readonly error            = signal('');

  readonly esRenovacion = computed(() => this.doc().idDoc != null);
  readonly requiereVigencia = computed(() => this.doc().tieneVigencia);

  readonly tiposAceptados = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.xls,.xlsx';
  readonly maxBytes = 20 * 1024 * 1024;

  readonly puedeSubir = computed(() => {
    if (!this.archivo()) return false;
    const fEmi = this.fechaEmision();
    const fVen = this.fechaVencimiento();
    // Si no hay vigencia, no se exigen fechas.
    if (!this.requiereVigencia()) return true;
    // Con vigencia: basta una de las dos (emisión o vencimiento).
    return !!(fEmi || fVen);
  });

  onArchivoSeleccionado(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > this.maxBytes) {
      this.error.set(`El archivo supera los 20 MB (pesa ${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
      return;
    }
    this.error.set('');
    this.archivo.set(file);
  }

  quitarArchivo(): void {
    this.archivo.set(null);
  }

  cerrar(): void { this.cerrado.emit(); }

  tamanoLegible(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  async subir(): Promise<void> {
    if (!this.puedeSubir() || this.subiendo()) return;
    this.subiendo.set(true);
    this.error.set('');
    try {
      const resultado = await this.ssomaSvc.subirDocTecnico(this.idTecnico(), {
        idRequisito:      this.doc().idRequisito,
        archivo:          this.archivo()!,
        fechaEmision:     this.fechaEmision() || null,
        fechaVencimiento: this.fechaVencimiento() || null,
        motivo:           this.motivo().trim() || null,
      });
      this.toastSvc.exito(this.esRenovacion()
        ? `Versión v${resultado.version} cargada. Estado: ${labelEstadoDoc(resultado.estado)}.`
        : 'Documento subido correctamente.');
      this.subido.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al subir el documento.');
    } finally {
      this.subiendo.set(false);
    }
  }
}
