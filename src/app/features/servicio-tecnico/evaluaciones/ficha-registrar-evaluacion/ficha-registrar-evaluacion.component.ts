import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HeroHeaderComponent } from '../../../../shared/ui/hero-header/hero-header.component';
import { BreadcrumbComponent } from '../../../../shared/ui/breadcrumb/breadcrumb.component';
import { SeccionComponent } from '../../../../shared/ui/seccion/seccion.component';
import { CampoComponent } from '../../../../shared/ui/campo/campo.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { FormFooterComponent } from '../../../../shared/ui/form-footer/form-footer.component';
import { EvaluacionesService } from '../../../../core/services/evaluaciones.service';
import { ToastService } from '../../../../core/services/toast.service';
import { breadcrumbServicioTecnico } from '../../../../core/constants/breadcrumbs';
import {
  EquipoClienteOpcion,
  RegistrarEvaluacionPeticion,
  RqElegibleParaEvaluacion,
  TecnicoDisponibleOpcion,
} from '../../../../core/models/evaluaciones.model';

/**
 * HU-102 — Ficha Registrar Evaluación.
 *
 * Refinamiento 21-dic: la ficha ya no pide motivo/prioridad/lugar/cantidad —
 * ahora captura equipos del cliente, fecha de visita y técnicos. Al emitir, la
 * Evaluación salta Mód 8 y queda directamente en la cola del móvil del técnico.
 *
 * Footer sticky: Cancelar · Guardar borrador · Emitir Evaluación.
 */
@Component({
  selector: 'app-ficha-registrar-evaluacion',
  imports: [
    CommonModule, FormsModule,
    HeroHeaderComponent, BreadcrumbComponent, SeccionComponent, CampoComponent, ButtonComponent,
    FormFooterComponent,
  ],
  templateUrl: './ficha-registrar-evaluacion.component.html',
  styleUrl: './ficha-registrar-evaluacion.component.scss',
})
export class FichaRegistrarEvaluacionComponent implements OnInit {
  private readonly svc    = inject(EvaluacionesService);
  private readonly toast  = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route  = inject(ActivatedRoute);

  readonly breadcrumb = breadcrumbServicioTecnico(
    { label: 'Evaluaciones', ruta: '/servicio-tecnico/evaluaciones' },
    'Nueva Evaluación',
  );

  readonly cargando  = signal(true);
  readonly emitiendo = signal(false);
  readonly error     = signal<string | null>(null);

  readonly rq               = signal<RqElegibleParaEvaluacion | null>(null);
  readonly equiposCliente   = signal<EquipoClienteOpcion[]>([]);
  readonly tecnicos         = signal<TecnicoDisponibleOpcion[]>([]);

  // ─── Formulario (signals) ───────────────────────────────────────────────

  readonly idSede          = signal<number | null>(null);
  readonly recojoEquipos   = signal<boolean>(false);
  readonly idsEquipos      = signal<Set<number>>(new Set<number>());
  readonly fechaEvaluacion = signal<string>('');
  readonly idTecnico       = signal<number | null>(null);
  readonly idTecnicoApoyo  = signal<number | null>(null);
  readonly observacionesInternas = signal('');

  // Buscador del picker de equipos
  readonly busquedaEquipo = signal('');

  /** Equipos del cliente filtrados por sede + texto. */
  readonly equiposFiltrados = computed(() => {
    const sede = this.idSede();
    const q = this.busquedaEquipo().trim().toLowerCase();
    return this.equiposCliente().filter(e => {
      if (sede != null && e.idSede != null && e.idSede !== sede) return false;
      if (!q) return true;
      return (e.numero ?? '').toLowerCase().includes(q)
          || (e.nombre ?? '').toLowerCase().includes(q)
          || (e.serie  ?? '').toLowerCase().includes(q)
          || (e.marca  ?? '').toLowerCase().includes(q)
          || (e.modelo ?? '').toLowerCase().includes(q);
    });
  });

  /** Equipos efectivamente seleccionados, en forma de lista. */
  readonly equiposSeleccionados = computed(() => {
    const ids = this.idsEquipos();
    return this.equiposCliente().filter(e => ids.has(e.idEquipo));
  });

  /** Técnicos disponibles para el campo "apoyo", excluyendo al responsable ya elegido. */
  readonly tecnicosApoyo = computed(() => {
    const r = this.idTecnico();
    return this.tecnicos().filter(t => t.idUsuario !== r);
  });

  /** Fecha mínima permitida (hoy) para el input date. */
  readonly fechaMinima = new Date().toISOString().slice(0, 10);

  readonly puedeEmitir = computed(() =>
    !!this.rq()
    && this.idSede() != null
    && this.idsEquipos().size > 0
    && !!this.fechaEvaluacion()
    && this.idTecnico() != null,
  );

  async ngOnInit(): Promise<void> {
    const idRqParam = this.route.snapshot.paramMap.get('idRq');
    const idRq = idRqParam ? Number(idRqParam) : null;
    if (!idRq || isNaN(idRq)) {
      this.error.set('No se especificó el RQ origen.');
      this.cargando.set(false);
      return;
    }

    try {
      const [elegibles, tecnicos] = await Promise.all([
        this.svc.obtenerRqsElegibles(),
        this.svc.obtenerTecnicosDisponibles(),
      ]);
      const rq = elegibles.find(r => r.idRq === idRq);
      if (!rq) {
        this.error.set('El RQ no está disponible para evaluación (ya tiene una activa o no pertenece al área Servicio Técnico).');
        return;
      }
      this.rq.set(rq);
      this.tecnicos.set(tecnicos);
      if (rq.sedes.length === 1) this.idSede.set(rq.sedes[0].idSede);

      // Cargamos los equipos del cliente para el selector.
      const equipos = await this.svc.obtenerEquiposDelCliente(rq.idCliente);
      this.equiposCliente.set(equipos);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo cargar el RQ.');
    } finally {
      this.cargando.set(false);
    }
  }

  // ─── Handlers ──────────────────────────────────────────────────────────

  toggleEquipo(idEquipo: number): void {
    this.idsEquipos.update(prev => {
      const next = new Set(prev);
      if (next.has(idEquipo)) next.delete(idEquipo);
      else next.add(idEquipo);
      return next;
    });
  }

  quitarEquipo(idEquipo: number): void {
    this.idsEquipos.update(prev => {
      const next = new Set(prev);
      next.delete(idEquipo);
      return next;
    });
  }

  irACrearEquipo(): void {
    const rq = this.rq();
    if (!rq) return;
    // Lleva al maestro de equipos del cliente para crear uno nuevo y volver.
    void this.router.navigate(
      ['/directorio/clientes', rq.idCliente, 'equipos', 'nuevo'],
      { queryParams: { volverA: this.router.url } },
    );
  }

  cambiarSede(idSede: number | null): void {
    // Al cambiar la sede, filtra equipos y limpia la selección de los que ya no apliquen.
    this.idSede.set(idSede);
    this.idsEquipos.update(prev => {
      const sigueValidos = new Set<number>();
      for (const id of prev) {
        const eq = this.equiposCliente().find(e => e.idEquipo === id);
        if (!eq || eq.idSede == null || eq.idSede === idSede) sigueValidos.add(id);
      }
      return sigueValidos;
    });
  }

  // ─── Acciones ──────────────────────────────────────────────────────────

  cancelar(): void {
    void this.router.navigate(['/servicio-tecnico/evaluaciones']);
  }

  async guardarBorrador(): Promise<void> {
    await this.guardar(false);
  }

  async emitir(): Promise<void> {
    if (!this.puedeEmitir()) return;
    await this.guardar(true);
  }

  private async guardar(emitir: boolean): Promise<void> {
    const rq = this.rq();
    if (!rq) return;

    this.emitiendo.set(true);
    try {
      const payload: RegistrarEvaluacionPeticion = {
        idRq:            rq.idRq,
        idSede:          this.idSede()!,
        recojoEquipos:   this.recojoEquipos(),
        idsEquipos:      Array.from(this.idsEquipos()),
        fechaEvaluacion: this.fechaEvaluacion(),
        idsTecnicos:     this.idTecnicoApoyo() != null
                            ? [this.idTecnico()!, this.idTecnicoApoyo()!]
                            : [this.idTecnico()!],
        observacionesInternas: this.observacionesInternas().trim() || null,
        emitir,
      };
      const r = await this.svc.registrar(payload);
      this.toast.exito(
        emitir
          ? `Evaluación ${r.numeroEvaluacion} emitida y programada.`
          : `Evaluación ${r.numeroEvaluacion} guardada como borrador.`,
      );
      void this.router.navigate(['/servicio-tecnico/evaluaciones']);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo guardar la Evaluación.');
    } finally {
      this.emitiendo.set(false);
    }
  }
}
