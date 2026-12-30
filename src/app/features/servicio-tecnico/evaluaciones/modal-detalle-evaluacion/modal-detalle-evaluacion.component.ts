import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { TabsComponent, Tab as TabDef } from '../../../../shared/ui/tabs/tabs.component';
import { EvaluacionesService } from '../../../../core/services/evaluaciones.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  AccionesEvaluacion,
  DetalleEvaluacion,
  ESTADO_LABEL,
  EventoHistorialEvaluacion,
} from '../../../../core/models/evaluaciones.model';
import { ModalReprogramarEvaluacionComponent } from '../modal-reprogramar-evaluacion/modal-reprogramar-evaluacion.component';
import { ModalAnularEvaluacionComponent } from '../modal-anular-evaluacion/modal-anular-evaluacion.component';

type Tab = 'resumen' | 'rq' | 'equipos' | 'programacion' | 'informe' | 'documentos' | 'historial';

const ICONO_EVENTO: Record<EventoHistorialEvaluacion, string> = {
  emitida:         'send',
  editada:         'edit',
  reprogramada:    'event_repeat',
  en_ejecucion:    'engineering',
  informe_subido:  'upload_file',
  finalizada:      'task_alt',
  anulada:         'cancel',
};

/** Alias del back → tipo que el HTML conoce. Por ejemplo "emision" → "emitida". */
const ALIAS_TIPO_HISTORIAL: Record<string, EventoHistorialEvaluacion> = {
  emitida:          'emitida',
  emision:          'emitida',
  editada:          'editada',
  edicion:          'editada',
  registro:         'editada',
  reprogramada:     'reprogramada',
  reprogramacion:   'reprogramada',
  en_ejecucion:     'en_ejecucion',
  ejecucion:        'en_ejecucion',
  informe_subido:   'informe_subido',
  informe:          'informe_subido',
  finalizada:       'finalizada',
  finalizacion:     'finalizada',
  cierre:           'finalizada',
  anulada:          'anulada',
  anulacion:        'anulada',
};

/**
 * ViewModel del detalle que consume el HTML. Mantiene la forma plana que la
 * vista espera (sede en vez de nombreSede, tecnico/tecnicoApoyo singular, etc.)
 * mientras el back devuelve el shape de DetalleEvaluacion. El mapeo se hace
 * en {@link ModalDetalleEvaluacionComponent.aViewModel}.
 */
interface DetalleViewModel {
  resumen: {
    idEvaluacion:         number;
    numeroEvaluacion:     string;
    estado:               DetalleEvaluacion['resumen']['estado'];
    recojoEquipos:        boolean;
    cliente:              string;
    ruc:                  string;
    sede:                 string;
    direccionSede:        string | null;
    contacto:             string | null;
    contactoCorreo:       string | null;
    contactoTelefono:     string | null;
    comercial:            string | null;
    fechaEmision:         string;
    fechaEvaluacion:      string;
    fechaInicioEjecucion: string | null;
    fechaFinalizada:      string | null;
  };
  rqOrigen: {
    idRq:                   number;
    numeroRq:               string;
    fechaRq:                string | null;
    descripcionCliente:     string;
    fechaSolicitadaCliente: string | null;
    comercial:              string | null;
  };
  equipos: {
    idEquipo: number;
    numero:   string;
    nombre:   string;
    tipo:     string;
    marca:    string;
    modelo:   string;
    serie:    string;
  }[];
  programacion: {
    fechaEvaluacion: string;
    idTecnico:       number | null;
    tecnico:         string | null;
    idTecnicoApoyo:  number | null;
    tecnicoApoyo:    string | null;
  };
  informe: { disponible: boolean; mensaje: string };
  documentos: {
    idDoc:       number;
    nombre:      string;
    tipo:        'foto' | 'manual' | 'pdf' | 'otro';
    tamanoBytes: number;
    subidoPor:   string;
    subidoEn:    string;
  }[];
  historial: {
    fecha:       string | null;
    tipo:        EventoHistorialEvaluacion;
    descripcion: string;
    usuario:     string | null;
  }[];
  observacionesInternas: string | null;
  acciones: AccionesEvaluacion;
}

/**
 * HU-104 — Modal Detalle de Evaluación (7 tabs).
 * Refinamiento 21-dic: la pestaña Programación se alimenta de la propia ficha.
 * El back manda {@link DetalleEvaluacion}; el componente lo proyecta a un
 * ViewModel local para no romper el HTML existente.
 */
@Component({
  selector: 'app-modal-detalle-evaluacion',
  imports: [CommonModule, DatePipe, ModalComponent, ButtonComponent, TabsComponent,
            ModalReprogramarEvaluacionComponent, ModalAnularEvaluacionComponent],
  templateUrl: './modal-detalle-evaluacion.component.html',
  styleUrl: './modal-detalle-evaluacion.component.scss',
})
export class ModalDetalleEvaluacionComponent implements OnInit {
  private readonly svc    = inject(EvaluacionesService);
  private readonly toast  = inject(ToastService);
  private readonly router = inject(Router);

  readonly idEvaluacion = input.required<number>();
  readonly cerrar     = output<void>();
  readonly actualizado = output<void>();

  readonly mostrarReprogramar = signal(false);
  readonly mostrarAnular      = signal(false);

  readonly ESTADO_LABEL = ESTADO_LABEL;
  readonly ICONO_EVENTO = ICONO_EVENTO;

  readonly cargando = signal(true);
  readonly error    = signal<string | null>(null);
  readonly detalle  = signal<DetalleViewModel | null>(null);

  readonly tab = signal<string>('resumen');

  readonly tabs = computed<TabDef[]>(() => {
    const d = this.detalle();
    return [
      { codigo: 'resumen',      label: 'Resumen' },
      { codigo: 'rq',           label: 'RQ Origen' },
      { codigo: 'equipos',      label: `Equipos (${d?.equipos.length ?? 0})` },
      { codigo: 'programacion', label: 'Programación' },
      { codigo: 'informe',      label: 'Informe' },
      { codigo: 'documentos',   label: `Documentos (${d?.documentos.length ?? 0})` },
      { codigo: 'historial',    label: 'Historial' },
    ];
  });

  readonly subtitulo = computed(() => {
    const d = this.detalle();
    if (!d) return null;
    const partes = [
      d.resumen.cliente,
      d.resumen.comercial ? `Responsable: ${d.resumen.comercial}` : null,
      d.resumen.fechaEmision
        ? `Emisión: ${new Date(d.resumen.fechaEmision).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })}`
        : null,
    ].filter(Boolean);
    return partes.join(' · ');
  });

  cambiarTab(codigo: string): void { this.tab.set(codigo); }

  async ngOnInit(): Promise<void> {
    try {
      const d = await this.svc.obtenerDetalle(this.idEvaluacion());
      this.detalle.set(this.aViewModel(d));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo cargar el detalle.');
    } finally {
      this.cargando.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }

  // ─── Acciones ──────────────────────────────────────────────────────────

  irAEditar(): void {
    const d = this.detalle();
    if (!d) return;
    // La ficha-registrar se puede reutilizar en modo edición cargando por id.
    // Hasta que se agregue la ruta de edición, llevamos al usuario a la ficha
    // nueva informándole que la edición vive allá cuando esté lista.
    this.toast.info('Edición de evaluaciones: próxima iteración.');
  }

  abrirReprogramar(): void { this.mostrarReprogramar.set(true); }
  abrirAnular():      void { this.mostrarAnular.set(true); }

  async onReprogramado(): Promise<void> {
    this.mostrarReprogramar.set(false);
    await this.recargar();
    this.actualizado.emit();
  }

  async onAnulado(): Promise<void> {
    this.mostrarAnular.set(false);
    await this.recargar();
    this.actualizado.emit();
  }

  private async recargar(): Promise<void> {
    try {
      const d = await this.svc.obtenerDetalle(this.idEvaluacion());
      this.detalle.set(this.aViewModel(d));
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo refrescar el detalle.');
    }
  }

  // ─── Mapeo DTO back → ViewModel del HTML ─────────────────────────────────

  private aViewModel(d: DetalleEvaluacion): DetalleViewModel {
    const responsable = d.programacion.tecnicos.find(t => t.rol === 'responsable') ?? d.programacion.tecnicos[0] ?? null;
    const apoyo       = d.programacion.tecnicos.find(t => t.rol === 'apoyo') ?? null;

    // Fechas de inicio/fin derivadas del historial — el back no las expone en Resumen.
    const evInicio = d.historial.find(e => e.tipo === 'en_ejecucion');
    const evFin    = d.historial.find(e => e.tipo === 'finalizada');

    return {
      resumen: {
        idEvaluacion:         d.resumen.idEvaluacion,
        numeroEvaluacion:     d.resumen.numeroEvaluacion,
        estado:               d.resumen.estado,
        recojoEquipos:        d.resumen.recojoEquipos,
        cliente:              d.resumen.cliente ?? '—',
        ruc:                  d.resumen.ruc ?? '—',
        sede:                 d.resumen.nombreSede ?? '—',
        direccionSede:        d.resumen.direccionSede ?? null,
        // El back del M18 no entrega contacto en el detalle (lo pedimos al cliente luego).
        contacto:             null,
        contactoCorreo:       null,
        contactoTelefono:     null,
        comercial:            d.rqOrigen.comercial ?? null,
        fechaEmision:         d.resumen.fechaEmision ?? '',
        fechaEvaluacion:      d.programacion.fechaEvaluacion ?? '',
        fechaInicioEjecucion: evInicio?.fecha ?? null,
        fechaFinalizada:      evFin?.fecha ?? null,
      },
      rqOrigen: {
        idRq:                   d.rqOrigen.idRq,
        numeroRq:               d.rqOrigen.numeroRq ?? '—',
        fechaRq:                d.rqOrigen.fechaRq ?? null,
        descripcionCliente:     d.rqOrigen.descripcionCliente ?? '',
        fechaSolicitadaCliente: d.rqOrigen.fechaSolicitada ?? null,
        comercial:              d.rqOrigen.comercial ?? null,
      },
      equipos: d.equipos.map(e => ({
        idEquipo: e.idEquipo,
        numero:   e.numero ?? '',
        nombre:   e.nombre ?? e.tipo ?? '',
        tipo:     e.tipo ?? '',
        marca:    e.marca ?? '',
        modelo:   e.modelo ?? '',
        serie:    e.serie ?? '',
      })),
      programacion: {
        fechaEvaluacion: d.programacion.fechaEvaluacion ?? '',
        idTecnico:       responsable?.idUsuario ?? null,
        tecnico:         responsable?.nombre ?? null,
        idTecnicoApoyo:  apoyo?.idUsuario ?? null,
        tecnicoApoyo:    apoyo?.nombre ?? null,
      },
      informe: { disponible: d.informe.disponible, mensaje: d.informe.mensaje },
      // El back aún no entrega metadata (tamaño, subidoPor). Placeholder razonable.
      documentos: d.documentos.map((doc, i) => ({
        idDoc:       i + 1,
        nombre:      doc.nombre,
        tipo:        this.normalizarTipoDoc(doc.tipo),
        tamanoBytes: 0,
        subidoPor:   '—',
        subidoEn:    doc.fecha ?? '',
      })),
      historial: d.historial.map(ev => ({
        fecha:       ev.fecha ?? null,
        tipo:        ALIAS_TIPO_HISTORIAL[ev.tipo?.toLowerCase() ?? ''] ?? 'editada',
        descripcion: ev.descripcion ?? ev.titulo,
        usuario:     ev.usuario ?? null,
      })),
      observacionesInternas: d.resumen.observacionesInternas ?? null,
      acciones: d.acciones,
    };
  }

  private normalizarTipoDoc(tipo: string | null | undefined): 'foto' | 'manual' | 'pdf' | 'otro' {
    const t = (tipo ?? '').toLowerCase();
    if (t.includes('foto') || t.includes('image') || t.includes('jpg') || t.includes('png')) return 'foto';
    if (t.includes('manual')) return 'manual';
    if (t.includes('pdf')) return 'pdf';
    return 'otro';
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  iniciales(nombre?: string | null): string {
    if (!nombre) return '?';
    const p = nombre.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
  }

  formatearPeso(bytes: number): string {
    if (bytes <= 0)           return '—';
    if (bytes < 1024)         return `${bytes} B`;
    if (bytes < 1024 * 1024)  return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  varianteEstado(estado: string): string {
    switch (estado) {
      case 'borrador':     return 'default';
      case 'programada':   return 'azul';
      case 'en_ejecucion': return 'morado';
      case 'finalizada':   return 'verde';
      case 'anulada':      return 'default';
      default:             return 'default';
    }
  }

  descargar(nombre: string): void {
    this.toast.info(`Descarga de ${nombre} — placeholder (pendiente storage).`);
  }
}
