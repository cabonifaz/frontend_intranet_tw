import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { RequisitoFichaSsoma } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

/**
 * HU-49 — Subir / reemplazar documento de proyecto de una OS.
 *
 * Si la OS está `enviada_cliente` o `aceptada_cliente` el back responde 409:
 * "cancela el envío antes de cambiar documentos". Si el documento previo estaba
 * observado, el nuevo nace limpio (sin la marca de observado).
 */
@Component({
  selector: 'app-modal-doc-proyecto',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  template: `
    <app-modal
      [titulo]="esReemplazo() ? 'Reemplazar documento' : 'Subir documento de proyecto'"
      ancho="md"
      icono="upload_file"
      iconoColor="azul"
      [subtitulo]="requisito().nombre"
      (cerrar)="cerrar()"
    >
      @if (error()) {
        <div class="modal-error">
          <span class="material-symbols-outlined">error</span>
          {{ error() }}
        </div>
      }

      @if (requisito().estado === 'observado') {
        <div class="modal-aviso">
          <span class="material-symbols-outlined">warning</span>
          <div>
            Este requisito tiene un documento <strong>observado</strong>.
            El nuevo documento lo reemplazará y se marcará como no observado.
          </div>
        </div>
      }

      @if (!archivo()) {
        <label class="file-drop">
          <input type="file" [accept]="tiposAceptados" (change)="onArchivoSeleccionado($event)" />
          <span class="material-symbols-outlined">cloud_upload</span>
          <span class="file-drop__titulo">Selecciona un archivo</span>
          <span class="file-drop__meta">PDF, PNG, JPG, WEBP, HEIC, DOC, DOCX, XLS, XLSX · máx 20 MB</span>
        </label>
      } @else {
        @if (archivo(); as f) {
          <div class="file-elegido">
            <span class="material-symbols-outlined">description</span>
            <div class="file-elegido__info">
              <span class="file-elegido__nombre">{{ f.name }}</span>
              <span class="file-elegido__meta">{{ tamanoLegible(f.size) }}</span>
            </div>
            <button type="button" class="file-elegido__quitar" (click)="quitarArchivo()" title="Cambiar archivo">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>
        }
      }

      <div class="grid-2">
        <app-campo label="Fecha de emisión" hint="Opcional.">
          <input type="date" [value]="fechaEmision()" (change)="fechaEmision.set($any($event.target).value)" />
        </app-campo>
        <app-campo label="Fecha de vencimiento" hint="Opcional, si el documento la tiene.">
          <input type="date" [value]="fechaVencimiento()" (change)="fechaVencimiento.set($any($event.target).value)" />
        </app-campo>
      </div>

      <div modalFooter class="modal-footer">
        <div class="modal-footer__acciones" style="margin-left:auto">
          <app-button variant="ghost" (clic)="cerrar()">Cancelar</app-button>
          <app-button
            variant="primary"
            icono="upload"
            [disabled]="!archivo()"
            [cargando]="subiendo()"
            (clic)="subir()"
          >
            {{ subiendo() ? 'Subiendo…' : (esReemplazo() ? 'Reemplazar documento' : 'Subir documento') }}
          </app-button>
        </div>
      </div>
    </app-modal>
  `,
  styles: [`
    .modal-error { display: flex; align-items: center; gap: 8px;
      padding: 10px 14px; background: #FEF2F2; border: 1px solid #FECACA;
      border-radius: 8px; font-size: 12px; color: #DC2626; margin-bottom: 14px;
      .material-symbols-outlined { font-size: 16px; }
    }
    .modal-aviso { display: grid; grid-template-columns: 24px 1fr; gap: 10px;
      padding: 10px 12px; background: #FFFBEB; color: #92400E;
      border: 1px solid #FDE68A; border-radius: 8px;
      font-size: 13px; line-height: 1.5; margin-bottom: 14px;
      .material-symbols-outlined { font-size: 20px; color: #D97706; }
      strong { color: #78350F; }
    }
    .modal-footer__acciones { display: flex; gap: 10px; }

    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 14px;
      @media (max-width: 600px) { grid-template-columns: 1fr; }
    }

    .file-drop {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 32px 20px; background: #F8FAFC;
      border: 2px dashed #CBD5E1; border-radius: 10px;
      cursor: pointer; text-align: center; color: #64748B;
      &:hover { background: #EFF6FF; border-color: #93C5FD; color: #1D4ED8; }
      input[type="file"] { display: none; }
      .material-symbols-outlined { font-size: 40px; margin-bottom: 8px; color: #94A3B8; }
      &__titulo { font-size: 14px; font-weight: 600; margin-bottom: 4px; }
      &__meta { font-size: 11px; color: #94A3B8; }
    }
    .file-elegido {
      display: grid; grid-template-columns: 24px 1fr 32px;
      gap: 10px; align-items: center;
      padding: 12px 14px; background: #EFF6FF;
      border: 1px solid #BFDBFE; border-radius: 8px;
      .material-symbols-outlined { color: #2563EB; font-size: 20px; }
      &__info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      &__nombre { font-size: 13px; color: #0F172A; font-weight: 500; word-break: break-all; }
      &__meta { font-size: 11px; color: #64748B; }
      &__quitar {
        display: flex; align-items: center; justify-content: center;
        width: 28px; height: 28px; background: transparent; border: 1px solid transparent;
        color: #64748B; border-radius: 6px; cursor: pointer;
        .material-symbols-outlined { font-size: 16px; }
        &:hover { background: #DBEAFE; color: #1D4ED8; }
      }
    }
  `],
})
export class ModalDocProyectoComponent {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs      = input.required<number>();
  readonly requisito = input.required<RequisitoFichaSsoma>();

  readonly subido  = output<void>();
  readonly cerrado = output<void>();

  readonly esReemplazo = computed(() => this.requisito().idDoc != null);

  readonly archivo          = signal<File | null>(null);
  readonly fechaEmision     = signal<string>('');
  readonly fechaVencimiento = signal<string>('');
  readonly subiendo         = signal(false);
  readonly error            = signal('');

  readonly tiposAceptados = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.xls,.xlsx';

  onArchivoSeleccionado(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      this.error.set(`El archivo supera los 20 MB.`);
      return;
    }
    this.error.set('');
    this.archivo.set(file);
  }

  quitarArchivo(): void { this.archivo.set(null); }

  tamanoLegible(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  cerrar(): void { this.cerrado.emit(); }

  async subir(): Promise<void> {
    if (!this.archivo() || this.subiendo()) return;
    this.subiendo.set(true);
    this.error.set('');
    try {
      await this.ssomaSvc.subirDocProyecto(this.idOs(), {
        idRequisito:      this.requisito().idRequisito,
        archivo:          this.archivo()!,
        fechaEmision:     this.fechaEmision() || null,
        fechaVencimiento: this.fechaVencimiento() || null,
      });
      this.toastSvc.exito(this.esReemplazo() ? 'Documento reemplazado.' : 'Documento subido.');
      this.subido.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al subir el documento.');
    } finally {
      this.subiendo.set(false);
    }
  }
}
