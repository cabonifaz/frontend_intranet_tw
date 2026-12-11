import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  PolizaSctrFicha,
  TecnicoListaItem,
  TecnicoVinculadoSctr,
  labelEstadoSctr,
} from '../../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../../shared/ui/header-bandeja/header-bandeja.component';
import { CampoComponent } from '../../../../shared/ui/campo/campo.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { SeccionComponent } from '../../../../shared/ui/seccion/seccion.component';
import { breadcrumbSsoma } from '../../../../core/constants/breadcrumbs';

/**
 * #4487 — Ficha de póliza SCTR (nueva / editar).
 *
 * El formulario se envía como FormData: proveedor + nroPoliza + fechas + idsTecnicos (JSON) +
 * observaciones + archivo. El archivo es obligatorio en alta y opcional en edición.
 */
@Component({
  selector: 'app-ficha-poliza-sctr',
  imports: [
    FormsModule,
    DatePipe,
    HeaderBandejaComponent,
    CampoComponent,
    ButtonComponent,
    SeccionComponent,
  ],
  templateUrl: './ficha-poliza-sctr.component.html',
  styleUrl: './ficha-poliza-sctr.component.scss',
})
export class FichaPolizaSctrComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);
  private readonly route    = inject(ActivatedRoute);
  private readonly router   = inject(Router);

  readonly idSctr = signal<number | null>(null);
  readonly esNueva = computed(() => this.idSctr() == null);

  readonly cargando  = signal(true);
  readonly guardando = signal(false);
  readonly error     = signal('');

  // Form
  readonly proveedor       = signal<string>('');
  readonly numeroPoliza    = signal<string>('');
  readonly fechaInicio     = signal<string>('');
  readonly fechaFin        = signal<string>('');
  readonly observaciones   = signal<string>('');
  readonly archivo         = signal<File | null>(null);
  readonly archivoActual   = signal<{ nombre: string; tamano: number } | null>(null);

  // Técnicos
  readonly busquedaTecnico = signal<string>('');
  readonly tecnicosDisponibles = signal<TecnicoListaItem[]>([]);
  readonly cargandoTecnicos    = signal(false);
  readonly tecnicosSeleccionados = signal<{ idTecnico: number; nombre: string; numeroDocumento: string | null; area: string | null }[]>([]);

  // Ficha cuando se edita
  readonly fichaOriginal = signal<PolizaSctrFicha | null>(null);

  readonly tiposAceptados = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.xls,.xlsx';
  readonly maxBytes = 20 * 1024 * 1024;

  readonly breadcrumb = computed(() => breadcrumbSsoma('Pólizas SCTR', this.esNueva() ? 'Nueva' : (this.fichaOriginal()?.poliza.proveedor ?? 'Editar')));

  readonly labelEstado = labelEstadoSctr;

  readonly puedeGuardar = computed(() => {
    if (!this.proveedor().trim())  return false;
    if (!this.fechaInicio())       return false;
    if (!this.fechaFin())          return false;
    if (new Date(this.fechaFin()) < new Date(this.fechaInicio())) return false;
    // En alta el archivo es obligatorio; en edición, mantiene el actual si no viene uno nuevo.
    if (this.esNueva() && !this.archivo()) return false;
    if (this.tecnicosSeleccionados().length === 0) return false;
    return true;
  });

  constructor() {
    // Busca técnicos automáticamente a medida que se escribe (debounce 300ms).
    effect((onCleanup) => {
      const q = this.busquedaTecnico().trim();
      if (q.length < 2) {
        this.tecnicosDisponibles.set([]);
        return;
      }
      const timer = setTimeout(() => this.buscarTecnicos(), 300);
      onCleanup(() => clearTimeout(timer));
    });
  }

  async ngOnInit(): Promise<void> {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam && idParam !== 'nueva' ? Number(idParam) : null;
    this.idSctr.set(id);

    if (id != null) {
      await this.cargarFicha(id);
    }
    this.cargando.set(false);
  }

  async cargarFicha(id: number): Promise<void> {
    try {
      const ficha = await this.ssomaSvc.obtenerPolizaSctr(id);
      this.fichaOriginal.set(ficha);

      const p = ficha.poliza;
      this.proveedor.set(p.proveedor);
      this.numeroPoliza.set(p.numeroPoliza ?? '');
      this.fechaInicio.set(p.fechaInicio.substring(0, 10));
      this.fechaFin.set(p.fechaFin.substring(0, 10));
      this.observaciones.set(p.observaciones ?? '');
      if (p.nombreArchivo) {
        this.archivoActual.set({ nombre: p.nombreArchivo, tamano: p.tamanoBytes ?? 0 });
      }

      // Solo preseleccionamos los vigentes (los desvinculados quedan como histórico).
      const vigentes = ficha.tecnicos.filter((t: TecnicoVinculadoSctr) => t.vigente);
      this.tecnicosSeleccionados.set(vigentes.map(t => ({
        idTecnico:       t.idTecnico,
        nombre:          t.nombre,
        numeroDocumento: t.numeroDocumento,
        area:            t.area,
      })));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo cargar la póliza.');
    }
  }

  async buscarTecnicos(): Promise<void> {
    const q = this.busquedaTecnico().trim();
    if (q.length < 2) {
      this.tecnicosDisponibles.set([]);
      return;
    }
    this.cargandoTecnicos.set(true);
    try {
      const todos = await this.ssomaSvc.obtenerTecnicos({ q });
      const idsSel = new Set(this.tecnicosSeleccionados().map(t => t.idTecnico));
      this.tecnicosDisponibles.set(todos.filter(t => !idsSel.has(t.idTecnico)));
    } catch {
      this.tecnicosDisponibles.set([]);
    } finally {
      this.cargandoTecnicos.set(false);
    }
  }

  vincular(t: TecnicoListaItem): void {
    this.tecnicosSeleccionados.update(curr => [...curr, {
      idTecnico:       t.idTecnico,
      nombre:          t.nombre,
      numeroDocumento: t.numeroDocumento,
      area:            t.area,
    }]);
    this.tecnicosDisponibles.update(curr => curr.filter(x => x.idTecnico !== t.idTecnico));
  }

  desvincular(idTecnico: number): void {
    this.tecnicosSeleccionados.update(curr => curr.filter(x => x.idTecnico !== idTecnico));
  }

  onArchivoSeleccionado(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > this.maxBytes) {
      this.error.set(`El archivo supera los 20 MB (pesa ${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
      return;
    }
    this.error.set('');
    this.archivo.set(file);
  }

  quitarArchivoNuevo(): void { this.archivo.set(null); }

  tamanoLegible(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  volver(): void { this.router.navigate(['/ssoma/polizas-sctr']); }

  async guardar(): Promise<void> {
    if (!this.puedeGuardar() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    const payload = {
      proveedor:     this.proveedor().trim(),
      numeroPoliza:  this.numeroPoliza().trim() || null,
      fechaInicio:   this.fechaInicio(),
      fechaFin:      this.fechaFin(),
      idsTecnicos:   this.tecnicosSeleccionados().map(t => t.idTecnico),
      observaciones: this.observaciones().trim() || null,
      archivo:       this.archivo(),
    };
    try {
      if (this.esNueva()) {
        await this.ssomaSvc.crearPolizaSctr(payload);
        this.toastSvc.exito('Póliza SCTR registrada.');
      } else {
        await this.ssomaSvc.actualizarPolizaSctr(this.idSctr()!, payload);
        this.toastSvc.exito('Póliza SCTR actualizada.');
      }
      this.router.navigate(['/ssoma/polizas-sctr']);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al guardar la póliza.');
    } finally {
      this.guardando.set(false);
    }
  }
}
