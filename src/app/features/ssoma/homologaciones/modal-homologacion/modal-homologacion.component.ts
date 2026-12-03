import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  HomologacionListaItem,
  MatrizClienteFila,
  MatrizTipoServicio,
} from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../shared/ui/campo/campo.component';

/**
 * HU-67 — Registrar o renovar una homologación.
 *
 * - Registro (`esRenovacion=false`): requiere Cliente + Tipo de servicio, además
 *   de archivo + fecha de emisión + fecha de vencimiento (ambas obligatorias).
 * - Renovación (`esRenovacion=true`): recibe el idHomologacion; solo archivo + fechas
 *   + nota. Crea una nueva versión.
 *
 * Carga los catálogos de Cliente/Tipo de servicio desde el GET /matriz (el back no
 * tiene un endpoint específico de dropdowns).
 */
@Component({
  selector: 'app-modal-homologacion',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-homologacion.component.html',
  styleUrl: './modal-homologacion.component.scss',
})
export class ModalHomologacionComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly homologacionEditar = input<HomologacionListaItem | null>(null);

  readonly guardado = output<void>();
  readonly cerrado  = output<void>();

  readonly esRenovacion = computed(() => this.homologacionEditar() != null);

  readonly cargandoCatalogos = signal(true);
  readonly clientes      = signal<MatrizClienteFila[]>([]);
  readonly tiposServicio = signal<MatrizTipoServicio[]>([]);

  readonly archivo          = signal<File | null>(null);
  readonly idCliente        = signal<number | null>(null);
  readonly idTipoServicio   = signal<number | null>(null);
  readonly fechaEmision     = signal<string>('');
  readonly fechaVencimiento = signal<string>('');
  readonly nota             = signal<string>('');

  readonly guardando = signal(false);
  readonly error     = signal('');

  readonly tiposAceptados = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.xls,.xlsx';
  readonly maxBytes = 20 * 1024 * 1024;

  readonly puedeGuardar = computed(() => {
    if (!this.fechaEmision() || !this.fechaVencimiento()) return false;
    if (this.esRenovacion()) {
      // En renovación el archivo es obligatorio (crea v+1).
      return !!this.archivo();
    }
    // En registro: cliente + servicio + archivo + fechas.
    return !!(this.idCliente() && this.idTipoServicio() && this.archivo());
  });

  async ngOnInit(): Promise<void> {
    const h = this.homologacionEditar();
    if (h) {
      // Prefill inútil para cliente/servicio (no se editan en renovar) pero sí para fechas sugeridas.
      this.fechaVencimiento.set('');
      this.fechaEmision.set('');
    }
    // Cargar catálogos solo cuando es registro (el combo cliente/servicio).
    if (!this.esRenovacion()) {
      try {
        const m = await this.ssomaSvc.obtenerMatriz();
        this.clientes.set(m.clientes);
        this.tiposServicio.set(m.tiposServicio);
      } catch (e: unknown) {
        this.error.set(e instanceof Error ? e.message : 'Error al cargar catálogos.');
      } finally {
        this.cargandoCatalogos.set(false);
      }
    } else {
      this.cargandoCatalogos.set(false);
    }
  }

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

  quitarArchivo(): void { this.archivo.set(null); }

  tamanoLegible(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  cerrar(): void { this.cerrado.emit(); }

  async guardar(): Promise<void> {
    if (!this.puedeGuardar() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      const h = this.homologacionEditar();
      if (h) {
        const r = await this.ssomaSvc.renovarHomologacion(h.idHomologacion, {
          archivo:          this.archivo()!,
          fechaEmision:     this.fechaEmision(),
          fechaVencimiento: this.fechaVencimiento(),
          nota:             this.nota().trim() || null,
        });
        this.toastSvc.exito(`Homologación renovada (v${r.version}).`);
      } else {
        await this.ssomaSvc.registrarHomologacion({
          idCliente:        this.idCliente()!,
          idTipoServicio:   this.idTipoServicio()!,
          archivo:          this.archivo()!,
          fechaEmision:     this.fechaEmision(),
          fechaVencimiento: this.fechaVencimiento(),
          nota:             this.nota().trim() || null,
        });
        this.toastSvc.exito('Homologación registrada.');
      }
      this.guardado.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al guardar la homologación.');
    } finally {
      this.guardando.set(false);
    }
  }

  get titulo(): string {
    return this.esRenovacion() ? 'Renovar homologación' : 'Nueva homologación';
  }

  get subtitulo(): string {
    const h = this.homologacionEditar();
    return h ? `${h.razonSocial} · ${h.tipoServicio}` : 'Cliente × Tipo de servicio';
  }
}
