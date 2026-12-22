import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { EmisionCertificadosService } from '../../../../core/services/emision-certificados.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  CertificadoListado,
  SubirCertificadoRespuesta,
  TipoCertificadoOpcion,
  ValidacionNumeroCertificado,
} from '../../../../core/models/emision-certificados.model';

export type ModoSubida = 'nuevo' | 'reemplazo';

/**
 * HU-101 — Modal para Subir o Reemplazar certificado (Excel) de un equipo.
 * Un solo componente con dos modos — el back distingue ambos casos por el estado del equipo.
 */
@Component({
  selector: 'app-modal-subir-certificado',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-subir-certificado.component.html',
  styleUrl: './modal-subir-certificado.component.scss',
})
export class ModalSubirCertificadoComponent {
  private readonly svc   = inject(EmisionCertificadosService);
  private readonly toast = inject(ToastService);

  readonly idOm       = input.required<number>();
  readonly certificado = input.required<CertificadoListado>();
  readonly modo       = input<ModoSubida>('nuevo');

  readonly cerrar  = output<void>();
  readonly subido  = output<SubirCertificadoRespuesta>();

  readonly archivo             = signal<File | null>(null);
  readonly idTipoCertificado   = signal<number | null>(null);
  readonly tiposCert           = signal<TipoCertificadoOpcion[]>([]);
  readonly validando           = signal(false);
  readonly validacion          = signal<ValidacionNumeroCertificado | null>(null);
  readonly subiendo            = signal(false);
  readonly error               = signal<string | null>(null);

  readonly titulo = computed(() =>
    this.modo() === 'reemplazo' ? 'Reemplazar certificado' : 'Subir certificado',
  );
  readonly subtitulo = computed(() => {
    const c = this.certificado();
    return `${c.equipo} · S/N ${c.serie}`;
  });
  readonly textoBotonPrimario = computed(() =>
    this.modo() === 'reemplazo' ? 'Reemplazar' : 'Subir',
  );
  readonly iconoColor = computed(() => this.modo() === 'reemplazo' ? 'ambar' as const : 'azul' as const);

  readonly nombreEsperado = computed(() => {
    const n = this.certificado().numeroCertificado;
    return n ? `${n}.xlsx o ${n}.pdf` : null;
  });

  readonly puedeSubir = computed(() => !!this.archivo() && !this.subiendo() && this.validacion()?.ok !== false);

  async ngOnInit(): Promise<void> {
    const c = this.certificado();
    this.idTipoCertificado.set(c.idTipoCertificado ?? null);
    try {
      this.tiposCert.set(await this.svc.obtenerTiposCertificado());
    } catch { /* silencioso */ }
  }

  onArchivoChange(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (!file) return;
    if (!/\.(xlsx|pdf)$/i.test(file.name)) {
      this.error.set('El archivo debe ser un .xlsx o .pdf');
      this.archivo.set(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.error.set('El archivo supera los 10 MB.');
      this.archivo.set(null);
      return;
    }
    this.error.set(null);
    this.archivo.set(file);
    void this.validarNombre(file);
  }

  private async validarNombre(file: File): Promise<void> {
    this.validando.set(true);
    try {
      const numero = file.name.replace(/\.(xlsx|pdf)$/i, '');
      const r = await this.svc.validarNumeroCertificado(
        this.idOm(),
        this.certificado().idOsEquipo,
        numero,
        this.modo() === 'reemplazo',
      );
      this.validacion.set(r);
    } finally {
      this.validando.set(false);
    }
  }

  async confirmar(): Promise<void> {
    const archivo = this.archivo();
    if (!archivo || this.subiendo()) return;
    this.subiendo.set(true);
    this.error.set(null);
    try {
      const peticion = { archivo, idTipoCertificado: this.idTipoCertificado() };
      const res = this.modo() === 'reemplazo'
        ? await this.svc.reemplazarCertificado(this.idOm(), this.certificado().idOsEquipo, peticion)
        : await this.svc.subirCertificado(this.idOm(), this.certificado().idOsEquipo, peticion);
      this.toast.exito(this.modo() === 'reemplazo'
        ? `Certificado ${res.numeroCertificado} reemplazado.`
        : `Certificado ${res.numeroCertificado} subido.`);
      this.subido.emit(res);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo subir el certificado.');
    } finally {
      this.subiendo.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }
}
