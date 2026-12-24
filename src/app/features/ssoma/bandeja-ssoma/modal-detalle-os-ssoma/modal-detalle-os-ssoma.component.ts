import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { SsomaService } from '../../../../core/services/ssoma.service';
import {
  CabeceraFichaSsoma,
  EnvioActivoSsoma,
  EventoTimelineSsoma,
  RequisitoFichaSsoma,
  TipoEventoTimelineSsoma,
  labelEstadoSsoma,
  labelEventoTimeline,
} from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { TabsComponent, Tab as TabDef } from '../../../../shared/ui/tabs/tabs.component';

type TabId = 'resumen' | 'detallado' | 'historial';
type ChipEvento = 'EMISIÓN' | 'ASIGNACIÓN' | 'DOC' | 'ESTADO' | 'ENVÍO' | 'ALERTA';

export interface PedidoEnviarCliente {
  idOs: number;
  numeroOs: string;
  razonSocial: string;
  requisitosPersonal: RequisitoFichaSsoma[];
  requisitosProyecto: RequisitoFichaSsoma[];
  requisitosEmpresa:  RequisitoFichaSsoma[];
}

export interface PedidoRegistrarRespuesta {
  idOs: number;
  numeroOs: string;
  envioActivo: EnvioActivoSsoma | null;
  requisitosProyecto: RequisitoFichaSsoma[];
}

/**
 * HU-48 — Modal detalle SSOMA de una OS/OM (read-only).
 * Click en fila de la bandeja → este modal. Botón "Gestionar en Ficha SSOMA" → HU-49.
 * NO permite subir docs, habilitar, autorizar excepción ni editar: toda gestión va en la ficha.
 */
@Component({
  selector: 'app-modal-detalle-os-ssoma',
  imports: [DatePipe, ModalComponent, ButtonComponent, TabsComponent],
  templateUrl: './modal-detalle-os-ssoma.component.html',
  styleUrl: './modal-detalle-os-ssoma.component.scss',
})
export class ModalDetalleOsSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly router   = inject(Router);

  readonly idOs       = input.required<number>();
  readonly tabInicial = input<TabId>('resumen');

  readonly cerrado               = output<void>();
  readonly pedirEnviar           = output<PedidoEnviarCliente>();
  readonly pedirRegistrarRespuesta = output<PedidoRegistrarRespuesta>();

  readonly cargando   = signal(true);
  readonly error      = signal('');
  readonly cabecera   = signal<CabeceraFichaSsoma | null>(null);
  readonly requisitos = signal<RequisitoFichaSsoma[]>([]);
  readonly eventos    = signal<EventoTimelineSsoma[]>([]);
  readonly envioActivo = signal<EnvioActivoSsoma | null>(null);

  readonly tabActivo = signal<TabId>('resumen');

  readonly puedeEnviarCliente = computed(() => {
    const e = this.cabecera()?.estadoSsoma;
    return e === 'habilitada_ssoma' || e === 'habilitada_con_excepcion';
  });

  readonly puedeRegistrarRespuesta = computed(() =>
    this.cabecera()?.estadoSsoma === 'enviada_cliente'
  );

  readonly labelEstadoSsoma = labelEstadoSsoma;

  // Clasificación por bloque
  readonly personal = computed(() => this.requisitos().filter(r => r.tipo === 'personal'));
  readonly proyecto = computed(() => this.requisitos().filter(r => r.tipo === 'proyecto'));
  readonly empresa  = computed(() => this.requisitos().filter(r => r.tipo === 'empresa'));

  readonly personalFaltantes = computed(() => this.personal().filter(r => !r.cumple));
  readonly proyectoFaltantes = computed(() => this.proyecto().filter(r => !r.cumple));
  readonly empresaFaltantes  = computed(() => this.empresa().filter(r => !r.cumple));

  readonly totalFaltantes = computed(() =>
    this.personalFaltantes().length + this.proyectoFaltantes().length + this.empresaFaltantes().length
  );

  readonly ultimos3Eventos = computed(() => this.eventos().slice(0, 3));

  /** Subtítulo del modal: Cliente · Tipo de servicio (datos del sub-header que movimos al header). */
  readonly subtituloModal = computed(() => {
    const c = this.cabecera();
    if (!c) return null;
    const partes = [c.razonSocial, c.tipoServicio].filter(Boolean);
    return partes.length ? partes.join(' · ') : null;
  });

  /** Definición de tabs para el componente compartido app-tabs. */
  readonly tabsDef = computed<TabDef[]>(() => {
    const faltantes = this.totalFaltantes();
    return [
      { codigo: 'resumen',    label: 'Resumen SSOMA',       icono: 'dashboard'   },
      {
        codigo: 'detallado',
        label: faltantes > 0 ? `Requisitos detallados (${faltantes})` : 'Requisitos detallados',
        icono: 'fact_check',
        alerta: faltantes > 0,
      },
      { codigo: 'historial',  label: 'Historial SSOMA',     icono: 'history'     },
    ];
  });

  readonly diasEsperando = computed(() => {
    const c = this.cabecera();
    if (!c?.estadoDesde) return 0;
    const ahora = Date.now();
    const desde = new Date(c.estadoDesde).getTime();
    return Math.max(0, Math.floor((ahora - desde) / (1000 * 60 * 60 * 24)));
  });

  async ngOnInit(): Promise<void> {
    this.tabActivo.set(this.tabInicial());
    await this.cargarDatos();
  }

  private async cargarDatos(): Promise<void> {
    this.cargando.set(true);
    try {
      const [ficha, timeline] = await Promise.all([
        this.ssomaSvc.obtenerFichaSsoma(this.idOs()),
        this.ssomaSvc.obtenerTimelineOsSsoma(this.idOs(), { tamano: 100 }),
      ]);
      this.cabecera.set(ficha.cabecera);
      this.requisitos.set(ficha.requisitos);
      this.envioActivo.set(ficha.envioActivo);
      this.eventos.set(timeline.eventos);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el detalle SSOMA.');
    } finally {
      this.cargando.set(false);
    }
  }

  cambiarTab(t: TabId): void { this.tabActivo.set(t); }
  cerrar(): void { this.cerrado.emit(); }

  solicitarEnvio(): void {
    const c = this.cabecera();
    if (!c) return;
    this.pedirEnviar.emit({
      idOs:               c.idOs,
      numeroOs:           c.numero,
      razonSocial:        c.razonSocial,
      requisitosPersonal: this.personal(),
      requisitosProyecto: this.proyecto(),
      requisitosEmpresa:  this.empresa(),
    });
  }

  solicitarRegistrarRespuesta(): void {
    const c = this.cabecera();
    if (!c) return;
    this.pedirRegistrarRespuesta.emit({
      idOs:               c.idOs,
      numeroOs:           c.numero,
      envioActivo:        this.envioActivo(),
      requisitosProyecto: this.proyecto(),
    });
  }

  gestionarEnFicha(): void {
    this.cerrar();
    this.router.navigate(['/ssoma/ficha', this.idOs()]);
  }

  irAInfoGeneral(): void {
    const c = this.cabecera();
    if (!c) return;
    // Tipo 'OS' → Mód 9, 'OM' → Mód 13. Por ahora navega a la ficha de la OS correspondiente.
    const base = c.tipo === 'OM' ? '/crm/ordenes-metrologia' : '/crm/ordenes-servicio';
    this.cerrar();
    this.router.navigate([base, c.idOs]);
  }

  // ─── helpers de presentación ────────────────────────────────────────────

  labelRequisitoEstado(estado: string): string {
    const map: Record<string, string> = {
      cumple:                 'Cumple',
      sin_tecnicos:           'Sin técnicos',
      cubierto_homologacion:  'Por homologación',
      cargado:                'Cargado',
      observado:              'Observado',
      faltante:               'Sin subir',
      vigente:                'Vigente',
      por_vencer:             'Por vencer',
      vencido:                'Vencido',
      no_cargado:             'No cargado',
    };
    return map[estado] ?? estado;
  }

  colorRequisitoEstado(estado: string): 'verde' | 'rojo' | 'ambar' | 'azul' | 'gris' {
    if (estado === 'cumple' || estado === 'vigente' || estado === 'cargado' || estado === 'cubierto_homologacion') return 'verde';
    if (estado === 'vencido' || estado === 'observado') return 'rojo';
    if (estado === 'por_vencer') return 'ambar';
    if (estado === 'sin_tecnicos' || estado === 'faltante' || estado === 'no_cargado') return 'ambar';
    return 'gris';
  }

  iniciales(nombre: string | null | undefined): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }

  /** Agrupa los 16 tipos del enum en ~5 chips cortos para el panel lateral. */
  chipEvento(t: TipoEventoTimelineSsoma): ChipEvento {
    if (t === 'os_recibida') return 'EMISIÓN';
    if (t === 'asignacion_usuario' || t === 'tipo_servicio_asignado') return 'ASIGNACIÓN';
    if (t === 'doc_proyecto_subido' || t === 'doc_proyecto_reemplazado' || t === 'solicitud_contabilidad') return 'DOC';
    if (t === 'habilitada_ssoma' || t === 'excepcion_autorizada' || t === 'aceptacion_cliente') return 'ESTADO';
    if (t === 'enviada_cliente' || t === 'cancelacion_envio' || t === 'observacion_cliente') return 'ENVÍO';
    return 'ALERTA';
  }

  colorChipEvento(c: ChipEvento): 'azul' | 'verde' | 'ambar' | 'rojo' | 'gris' {
    if (c === 'EMISIÓN' || c === 'ASIGNACIÓN') return 'azul';
    if (c === 'ESTADO') return 'verde';
    if (c === 'DOC' || c === 'ENVÍO') return 'gris';
    return 'rojo';
  }

  labelEvento(t: TipoEventoTimelineSsoma): string { return labelEventoTimeline(t); }

  colorEvento(t: TipoEventoTimelineSsoma): 'verde' | 'rojo' | 'azul' | 'ambar' | 'gris' {
    if (t === 'habilitada_ssoma' || t === 'aceptacion_cliente') return 'verde';
    if (t === 'excepcion_autorizada') return 'ambar';
    if (t === 'observacion_cliente' || t === 'cancelacion_envio' ||
        t === 're_validacion' || t === 're_validacion_matriz' ||
        t === 're_validacion_doc_tecnico' || t === 'vencimiento_doc_tw') return 'rojo';
    if (t === 'enviada_cliente' || t === 'doc_proyecto_subido' || t === 'doc_proyecto_reemplazado') return 'azul';
    return 'gris';
  }

  /** Resumen legible del payload para el historial (mismo patrón que modal-timeline). */
  resumenPayload(tipo: TipoEventoTimelineSsoma, payload: string | null): string | null {
    if (!payload) return null;
    let p: Record<string, unknown>;
    try { p = JSON.parse(payload); } catch { return null; }

    const fmtFecha = (f: unknown): string =>
      typeof f === 'string' && f.length >= 10 ? f.slice(0, 10).split('-').reverse().join('/') : String(f);

    switch (tipo) {
      case 'os_recibida':             return p['origen'] ? `Origen: ${String(p['origen']).replace(/_/g, ' ')}` : null;
      case 'asignacion_usuario':      return (p['nombreNuevo'] ?? p['nombre']) ? `Asignado a ${p['nombreNuevo'] ?? p['nombre']}` : 'Usuario SSOMA liberado';
      case 'tipo_servicio_asignado':  return p['tipoServicio'] ? `Tipo de servicio: ${p['tipoServicio']}` : null;
      case 'doc_proyecto_subido':
      case 'doc_proyecto_reemplazado':
        return p['requisito'] && p['archivo'] ? `${p['requisito']} · ${p['archivo']}` : (p['requisito'] ?? p['archivo'] ?? null) as string | null;
      case 'habilitada_ssoma': {
        const tec = p['tecnicosHabilitados'];
        return typeof tec === 'number' ? `${tec} técnico${tec === 1 ? '' : 's'} habilitado${tec === 1 ? '' : 's'}` : null;
      }
      case 'excepcion_autorizada':    return p['motivo'] ? `Motivo: ${p['motivo']}` : null;
      case 'enviada_cliente': {
        const dest = Array.isArray(p['destinatarios']) ? (p['destinatarios'] as unknown[]).length : 0;
        return `${dest} destinatario${dest === 1 ? '' : 's'}`;
      }
      case 'cancelacion_envio':       return p['motivo'] ? `Motivo: ${p['motivo']}` : 'Envío cancelado';
      case 'aceptacion_cliente':      return p['fechaAceptacion'] ? `Aceptado el ${fmtFecha(p['fechaAceptacion'])}` : null;
      case 'observacion_cliente':     return (p['nota'] ?? p['comentario']) as string | null;
      default: return null;
    }
  }
}
