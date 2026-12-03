import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { EventoTimelineSsoma, labelEventoTimeline } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';

/**
 * HU-71 — Timeline / historial de la OS SSOMA.
 *
 * Fuente: GET /os/{idOs}/timeline. Eventos solo-insert (no editables ni borrables).
 * El PDF se descarga vía el builder de URL + fetch con Bearer + blob.
 */
@Component({
  selector: 'app-modal-timeline-ssoma',
  imports: [ModalComponent, ButtonComponent, DatePipe],
  templateUrl: './modal-timeline-ssoma.component.html',
  styleUrl: './modal-timeline-ssoma.component.scss',
})
export class ModalTimelineSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs     = input.required<number>();
  readonly numeroOs = input.required<string>();

  readonly cerrado = output<void>();

  readonly cargando   = signal(true);
  readonly error      = signal('');
  readonly eventos    = signal<EventoTimelineSsoma[]>([]);
  readonly cabecera   = signal<{ razonSocial: string; estadoSsoma: string | null } | null>(null);

  readonly exportando = signal(false);

  /** HU-71 · Filtro por tipo de evento (chips). */
  readonly filtro = signal<'todos' | 'subidas' | 'excepciones' | 'revalidaciones'>('todos');

  readonly enriquecidos = computed(() => {
    const f = this.filtro();
    return this.eventos()
      .filter(e => this.coincideFiltro(e.tipo, f))
      .map(e => ({
        ...e,
        etiqueta:  labelEventoTimeline(e.tipo),
        iniciales: this.iniciales(e.usuario),
        color:     this.colorPorTipo(e.tipo),
        resumen:   this.resumenPayload(e.tipo, e.payload),
      }));
  });

  private coincideFiltro(tipo: EventoTimelineSsoma['tipo'], f: 'todos' | 'subidas' | 'excepciones' | 'revalidaciones'): boolean {
    if (f === 'todos') return true;
    if (f === 'subidas') return tipo === 'doc_proyecto_subido' || tipo === 'doc_proyecto_reemplazado';
    if (f === 'excepciones') return tipo === 'excepcion_autorizada';
    if (f === 'revalidaciones') return tipo === 're_validacion' || tipo === 're_validacion_matriz' || tipo === 're_validacion_doc_tecnico';
    return true;
  }

  async ngOnInit(): Promise<void> {
    try {
      const r = await this.ssomaSvc.obtenerTimelineOsSsoma(this.idOs(), { tamano: 500 });
      this.cabecera.set({ razonSocial: r.cabecera.razonSocial, estadoSsoma: r.cabecera.estadoSsoma });
      this.eventos.set(r.eventos);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el timeline.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }

  async exportarPdf(): Promise<void> {
    if (this.exportando()) return;
    this.exportando.set(true);
    const url = this.ssomaSvc.urlTimelinePdf(this.idOs());
    try {
      const token = sessionStorage.getItem('tw_token') ?? '';
      const resp = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `timeline-ssoma-${this.numeroOs()}.pdf`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      this.toastSvc.exito('PDF descargado.');
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo exportar el PDF.');
    } finally {
      this.exportando.set(false);
    }
  }

  private iniciales(nombre: string | null): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }

  /**
   * Convierte el payload JSON (viene como string del back) a un resumen legible
   * según el tipo de evento. Devuelve null si no hay nada útil que mostrar.
   */
  private resumenPayload(tipo: EventoTimelineSsoma['tipo'], payload: string | null): string | null {
    if (!payload) return null;
    let p: Record<string, unknown>;
    try { p = JSON.parse(payload); } catch { return null; }

    const fmtFecha = (f: unknown): string =>
      typeof f === 'string' && f.length >= 10 ? f.slice(0, 10).split('-').reverse().join('/') : String(f);

    switch (tipo) {
      case 'os_recibida': {
        const origen = String(p['origen'] ?? '').replace(/_/g, ' ');
        return origen ? `Origen: ${origen}` : null;
      }
      case 'asignacion_usuario': {
        const n = p['nombreNuevo'] ?? p['nombre'] ?? p['usuario'];
        return n ? `Asignado a ${n}` : 'Usuario SSOMA liberado';
      }
      case 'tipo_servicio_asignado': {
        const t = p['tipoServicio'] ?? p['nombre'];
        return t ? `Tipo de servicio: ${t}` : null;
      }
      case 'doc_proyecto_subido':
      case 'doc_proyecto_reemplazado': {
        const req = p['requisito'];
        const arch = p['archivo'];
        if (req && arch) return `${req} · ${arch}`;
        return (req ?? arch ?? null) as string | null;
      }
      case 'solicitud_contabilidad': {
        const tec = Array.isArray(p['tecnicos']) ? (p['tecnicos'] as unknown[]).length : null;
        const req = p['requisito'] ?? p['nombreRequisito'];
        const partes = [req ? `${req}` : null, tec ? `${tec} técnico${tec === 1 ? '' : 's'}` : null].filter(Boolean);
        return partes.length ? partes.join(' · ') : null;
      }
      case 'habilitada_ssoma': {
        const tec = p['tecnicosHabilitados'];
        const causa = String(p['causa'] ?? '').replace(/_/g, ' ');
        const partes = [
          causa ? `Causa: ${causa}` : null,
          typeof tec === 'number' ? `${tec} técnico${tec === 1 ? '' : 's'} habilitado${tec === 1 ? '' : 's'}` : null,
        ].filter(Boolean);
        return partes.length ? partes.join(' · ') : null;
      }
      case 're_validacion':
      case 're_validacion_matriz':
      case 're_validacion_doc_tecnico': {
        const causa = String(p['causa'] ?? '').replace(/_/g, ' ');
        const nuevo = p['estadoNuevo'];
        const partes = [causa ? `Causa: ${causa}` : null, nuevo ? `Nuevo estado: ${nuevo}` : null].filter(Boolean);
        return partes.length ? partes.join(' · ') : null;
      }
      case 'vencimiento_doc_tw': {
        const doc = p['documento'] ?? p['requisito'];
        return doc ? `Venció: ${doc}` : null;
      }
      case 'excepcion_autorizada': {
        const motivo = p['motivo'];
        return motivo ? `Motivo: ${motivo}` : null;
      }
      case 'enviada_cliente': {
        const dest = Array.isArray(p['destinatarios']) ? (p['destinatarios'] as unknown[]).length : 0;
        const adj  = Array.isArray(p['docsAdjuntos'])  ? (p['docsAdjuntos']  as unknown[]).length : 0;
        return `${dest} destinatario${dest === 1 ? '' : 's'} · ${adj} adjunto${adj === 1 ? '' : 's'}`;
      }
      case 'cancelacion_envio': {
        const motivo = p['motivo'];
        return motivo ? `Motivo: ${motivo}` : 'Envío cancelado';
      }
      case 'aceptacion_cliente': {
        const fecha = p['fechaAceptacion'];
        const nota  = p['nota'];
        const partes = [fecha ? `Aceptado el ${fmtFecha(fecha)}` : null, nota ? `Nota: ${nota}` : null].filter(Boolean);
        return partes.length ? partes.join(' · ') : null;
      }
      case 'observacion_cliente': {
        const nota = p['nota'] ?? p['comentario'];
        const obs = Array.isArray(p['docsObservados']) ? (p['docsObservados'] as unknown[]).length : 0;
        const partes = [nota ? `${nota}` : null, obs ? `${obs} doc${obs === 1 ? '' : 's'} observado${obs === 1 ? '' : 's'}` : null].filter(Boolean);
        return partes.length ? partes.join(' · ') : null;
      }
      default: return null;
    }
  }

  private colorPorTipo(t: EventoTimelineSsoma['tipo']): 'verde' | 'rojo' | 'azul' | 'ambar' | 'gris' {
    if (t === 'habilitada_ssoma' || t === 'aceptacion_cliente') return 'verde';
    if (t === 'excepcion_autorizada') return 'ambar';
    if (t === 'observacion_cliente' || t === 'cancelacion_envio' ||
        t === 're_validacion' || t === 're_validacion_matriz' ||
        t === 're_validacion_doc_tecnico' || t === 'vencimiento_doc_tw') return 'rojo';
    if (t === 'enviada_cliente' || t === 'doc_proyecto_subido' || t === 'doc_proyecto_reemplazado') return 'azul';
    return 'gris';
  }
}
