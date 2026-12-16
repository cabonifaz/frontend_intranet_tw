import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProgramacionOperativaService } from '../../../../core/services/programacion-operativa.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  BusquedaTecnicos,
  PreasignarRequest,
  PreasignarResultado,
  TecnicoProgramacion,
} from '../../../../core/models/programacion-operativa.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * #14-dic (bloque #1 Ops↔SSOMA) — Modal de pre-asignación individual o masiva.
 *
 * - Individual: `idsOs` con 1 solo id (desde el botón de la fila).
 * - Masiva:     `idsOs` con hasta 20 ids (desde el modo de selección múltiple).
 *
 * El contrato del back:
 * - `POST /api/operaciones/programacion/preasignar`.
 * - Mismo cliente para todas las OS de un envío masivo.
 * - Mismo técnico principal + franja horaria para todas.
 * - Todo-o-nada: si una OS falla, responde 400 y no guarda ninguna.
 */
@Component({
  selector: 'app-modal-preasignar',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-preasignar.component.html',
  styleUrl: './modal-preasignar.component.scss',
})
export class ModalPreasignarComponent implements OnInit {
  private readonly svc   = inject(ProgramacionOperativaService);
  private readonly toast = inject(ToastService);

  /** IDs de OS a pre-asignar. 1 = individual, 2-20 = masiva (mismo cliente). */
  readonly idsOs = input.required<number[]>();

  readonly cerrar      = output<void>();
  readonly preasignado = output<PreasignarResultado>();

  // Form
  readonly fechaTentativa     = signal<string>('');  // yyyy-MM-dd
  readonly horaInicio         = signal<string>('');  // HH:mm
  readonly horaFin            = signal<string>('');  // HH:mm
  readonly idTecnicoPrincipal = signal<number | null>(null);
  readonly idsTecnicosApoyo   = signal<Set<number>>(new Set());
  readonly observaciones      = signal<string>('');

  // Datos
  readonly cargandoTecnicos = signal(true);
  readonly guardando        = signal(false);
  readonly tecnicos         = signal<TecnicoProgramacion[]>([]);
  readonly busqueda         = signal<string>('');

  readonly esMasiva = computed(() => this.idsOs().length > 1);
  readonly titulo   = computed(() => this.esMasiva()
    ? `Pre-asignar ${this.idsOs().length} órdenes`
    : 'Pre-asignar orden',
  );

  readonly tecnicosFiltrados = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    if (!q) return this.tecnicos();
    return this.tecnicos().filter(t =>
      t.nombre.toLowerCase().includes(q) ||
      (t.cargo ?? '').toLowerCase().includes(q),
    );
  });

  readonly minFecha = computed(() => new Date().toISOString().slice(0, 10));

  readonly puedeGuardar = computed(() => {
    if (!this.fechaTentativa()) return false;
    if (this.idTecnicoPrincipal() == null) return false;
    // La franja horaria es todo-o-nada
    const hi = this.horaInicio(), hf = this.horaFin();
    if (!!hi !== !!hf) return false;
    if (hi && hf && hi >= hf) return false;
    return !this.guardando();
  });

  async ngOnInit(): Promise<void> {
    // Cargar técnicos usando el primer idOs (para que el back aplique filtros SSOMA
    // del cliente; en masiva todas las OS son del mismo cliente por contrato).
    try {
      const primerIdOs = this.idsOs()[0];
      const r: BusquedaTecnicos = await this.svc.buscarTecnicos(primerIdOs, {
        soloDisponibles: false,
        soloSsomaConforme: false,
      });
      this.tecnicos.set(r.tecnicos);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudieron cargar los técnicos.');
    } finally {
      this.cargandoTecnicos.set(false);
    }
  }

  // ─── Handlers ────────────────────────────────────────────────────────────

  elegirPrincipal(id: number): void {
    // Si el principal estaba como apoyo, lo quito de apoyos
    const apoyos = new Set(this.idsTecnicosApoyo());
    apoyos.delete(id);
    this.idsTecnicosApoyo.set(apoyos);
    this.idTecnicoPrincipal.set(id);
  }

  toggleApoyo(id: number): void {
    if (this.idTecnicoPrincipal() === id) return;
    const apoyos = new Set(this.idsTecnicosApoyo());
    if (apoyos.has(id)) apoyos.delete(id); else apoyos.add(id);
    this.idsTecnicosApoyo.set(apoyos);
  }

  esPrincipal(id: number): boolean { return this.idTecnicoPrincipal() === id; }
  esApoyo(id: number): boolean     { return this.idsTecnicosApoyo().has(id); }

  async confirmar(): Promise<void> {
    if (!this.puedeGuardar()) return;
    this.guardando.set(true);
    try {
      const req: PreasignarRequest = {
        idsOs:              this.idsOs(),
        fechaTentativa:     this.fechaTentativa(),
        horaInicio:         this.horaInicio() || null,
        horaFin:            this.horaFin() || null,
        idTecnicoPrincipal: this.idTecnicoPrincipal()!,
        idsTecnicosApoyo:   [...this.idsTecnicosApoyo()],
        observaciones:      this.observaciones().trim() || null,
      };
      const r = await this.svc.preasignar(req);
      this.toast.exito(this.esMasiva()
        ? `${r.length} órdenes pre-asignadas correctamente.`
        : `OS ${r[0]?.numero ?? ''} pre-asignada correctamente.`,
      );
      this.preasignado.emit(r);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo pre-asignar.');
    } finally {
      this.guardando.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }
}
