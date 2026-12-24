import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PropuestaDraftService } from '../../../../../core/services/propuesta-draft.service';
import { GrupoBloque } from '../../../../../core/models/propuesta-detalle.model';
import { DoblePanelComponent } from '../../../../../shared/ui/doble-panel/doble-panel.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';

export interface TextoCatalogo {
  id:        number;
  texto:     string;
  categoria: string;
  /** #4512 — flag del maestro de textos base; si es `true` y la propuesta es nueva,
   *  el texto se autoinserta como viñeta al abrir la sección. */
  esPredeterminado?: boolean;
}

/**
 * Componente interno compartido por las secciones 4 (Detalle), 5 (Recomendaciones),
 * 7 (Suministros Cliente) y 8 (Condiciones). Todas usan el mismo patrón:
 *   catálogo de textos a la izq ↔ bloques jerárquicos editables a la der.
 */
@Component({
  selector: 'app-bloques-textos',
  imports: [FormsModule, DoblePanelComponent, ButtonComponent],
  templateUrl: './bloques-textos.component.html',
  styleUrl: './bloques-textos.component.scss',
})
export class BloquesTextosComponent {
  readonly draftSvc = inject(PropuestaDraftService);

  readonly tituloCatalogo    = input<string>('Catálogo de Textos Base');
  readonly tituloSeleccion   = input<string>('Bloques en la Propuesta');
  readonly filtroPlaceholder = input<string>('Filtrar...');
  readonly categoriaFiltro   = input<string>('Textos Base');
  readonly textosCatalogo    = input<TextoCatalogo[]>([]);
  readonly campoDraft        = input.required<'bloquesDetalle' | 'bloquesRecomendaciones' | 'bloquesSuministrosCliente' | 'bloquesCondiciones'>();

  readonly cambios = output<GrupoBloque[]>();

  readonly busqueda = signal('');
  readonly textoSeleccionado = signal<number | null>(null);
  readonly grupoActivo = signal<string | null>(null);

  readonly textosFiltrados = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return q ? this.textosCatalogo().filter(t => t.texto.toLowerCase().includes(q)) : this.textosCatalogo();
  });

  readonly grupos = computed(() =>
    (this.draftSvc.draft()[this.campoDraft()] as GrupoBloque[]) ?? []
  );

  private updateDraft(grupos: GrupoBloque[]): void {
    this.draftSvc.actualizar({ [this.campoDraft()]: grupos } as Partial<ReturnType<typeof this.draftSvc.draft>>);
  }

  constructor() {
    // #4512 — Autoinsertar textos predeterminados cuando la propuesta es NUEVA
    // (idPropuesta == null) y la sección del draft está vacía. Se ejecuta una
    // sola vez porque, al escribir al draft, la guard `bloquesActuales.length > 0`
    // frena las siguientes corridas.
    effect(() => {
      const catalogo = this.textosCatalogo();
      if (catalogo.length === 0) return;
      const d = this.draftSvc.draft();
      if (d.idPropuesta != null) return;
      const campo = this.campoDraft();
      const actuales = (d[campo] as GrupoBloque[] | undefined) ?? [];
      if (actuales.length > 0) return;
      const predeterminados = catalogo.filter(t => t.esPredeterminado);
      if (predeterminados.length === 0) return;
      const grupo: GrupoBloque = {
        id: 'g_predeterminados_' + Date.now(),
        titulo: '',
        vinetas: predeterminados.map((t, i) => ({
          id: 'v_pred_' + t.id + '_' + i,
          texto: t.texto,
        })),
      };
      this.updateDraft([grupo]);
    });
  }

  onBuscar(q: string): void { this.busqueda.set(q); }

  agregarGrupo(): void {
    // #4512 — el título queda vacío; el placeholder "Nuevo grupo" guía al usuario.
    const nuevos = [...this.grupos(), {
      id: 'g_' + Date.now(),
      titulo: '',
      vinetas: [],
    }];
    this.updateDraft(nuevos);
  }

  agregarVinetaAlActivo(): void {
    const id = this.grupoActivo();
    const textoId = this.textoSeleccionado();
    if (!id || textoId == null) return;
    const texto = this.textosCatalogo().find(t => t.id === textoId);
    if (!texto) return;
    const nuevos = this.grupos().map(g =>
      g.id === id
        ? { ...g, vinetas: [...g.vinetas, { id: 'v_' + Date.now(), texto: texto.texto }] }
        : g
    );
    this.updateDraft(nuevos);
  }

  agregar(): void {
    // Si no hay grupo activo, crea uno vacío y agrega la viñeta ahí
    if (!this.grupoActivo()) {
      const nuevoGrupoId = 'g_' + Date.now();
      const textoId = this.textoSeleccionado();
      if (textoId == null) {
        this.agregarGrupo();
        return;
      }
      const texto = this.textosCatalogo().find(t => t.id === textoId);
      if (!texto) return;
      this.updateDraft([...this.grupos(), {
        id: nuevoGrupoId,
        titulo: '',
        vinetas: [{ id: 'v_' + Date.now(), texto: texto.texto }],
      }]);
      this.grupoActivo.set(nuevoGrupoId);
    } else {
      this.agregarVinetaAlActivo();
    }
  }

  quitar(): void {
    const id = this.grupoActivo();
    if (!id) return;
    this.updateDraft(this.grupos().filter(g => g.id !== id));
    this.grupoActivo.set(null);
  }

  eliminarVineta(grupoId: string, vinetaId: string): void {
    this.updateDraft(this.grupos().map(g =>
      g.id === grupoId ? { ...g, vinetas: g.vinetas.filter(v => v.id !== vinetaId) } : g
    ));
  }

  actualizarTituloGrupo(grupoId: string, titulo: string): void {
    this.updateDraft(this.grupos().map(g => g.id === grupoId ? { ...g, titulo } : g));
  }

  actualizarTextoVineta(grupoId: string, vinetaId: string, texto: string): void {
    this.updateDraft(this.grupos().map(g =>
      g.id === grupoId
        ? { ...g, vinetas: g.vinetas.map(v => v.id === vinetaId ? { ...v, texto } : v) }
        : g
    ));
  }

  totalVinetas = computed(() => this.grupos().reduce((acc, g) => acc + g.vinetas.length, 0));

  // Observación 19 (31/10): el cliente pidió poder reordenar los textos del detalle
  // moviéndolos arriba / abajo. Se aplica tanto a GRUPOS como a VIÑETAS dentro de cada
  // grupo. El componente es compartido por Detalle, Recomendaciones, Suministros
  // Cliente y Condiciones, así que todas las secciones ganan el reordenamiento.
  // Observación 19 v2 (feedback 2026-11-03): el usuario pidió quitar las flechas
  // ↑↓ (muy cargado junto al botón X) y reemplazarlas por drag-and-drop puro.
  // Usamos HTML5 nativo para no sumar dependencias (@angular/cdk).

  /** Qué item se está arrastrando. */
  readonly dragState = signal<
    | { kind: 'grupo'; grupoId: string }
    | { kind: 'vineta'; grupoId: string; vinetaId: string }
    | null
  >(null);

  // Signals derivadas: evitan el problema de type-narrowing de Angular en el
  // template cuando se accede a campos de una union por múltiples llamadas
  // a dragState() consecutivas.
  readonly dragGrupoId  = computed(() => {
    const d = this.dragState();
    return d?.kind === 'grupo' ? d.grupoId : null;
  });
  readonly dragVinetaId = computed(() => {
    const d = this.dragState();
    return d?.kind === 'vineta' ? d.vinetaId : null;
  });

  onDragStartGrupo(ev: DragEvent, grupoId: string): void {
    this.dragState.set({ kind: 'grupo', grupoId });
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', grupoId);
    }
  }

  onDragStartVineta(ev: DragEvent, grupoId: string, vinetaId: string): void {
    ev.stopPropagation();
    this.dragState.set({ kind: 'vineta', grupoId, vinetaId });
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', vinetaId);
    }
  }

  onDragOver(ev: DragEvent): void {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
  }

  onDragEnd(): void { this.dragState.set(null); }

  onDropGrupo(ev: DragEvent, targetGrupoId: string): void {
    ev.preventDefault();
    ev.stopPropagation();
    const d = this.dragState();
    this.dragState.set(null);
    if (!d || d.kind !== 'grupo' || d.grupoId === targetGrupoId) return;
    const grupos = this.grupos();
    const srcIdx = grupos.findIndex(g => g.id === d.grupoId);
    const dstIdx = grupos.findIndex(g => g.id === targetGrupoId);
    if (srcIdx < 0 || dstIdx < 0) return;
    const copia = [...grupos];
    const [movido] = copia.splice(srcIdx, 1);
    copia.splice(dstIdx, 0, movido);
    this.updateDraft(copia);
  }

  onDropVineta(ev: DragEvent, grupoId: string, targetVinetaId: string): void {
    ev.preventDefault();
    ev.stopPropagation();
    const d = this.dragState();
    this.dragState.set(null);
    if (!d || d.kind !== 'vineta' || d.grupoId !== grupoId || d.vinetaId === targetVinetaId) return;
    const grupos = this.grupos().map(g => {
      if (g.id !== grupoId) return g;
      const srcIdx = g.vinetas.findIndex(v => v.id === d.vinetaId);
      const dstIdx = g.vinetas.findIndex(v => v.id === targetVinetaId);
      if (srcIdx < 0 || dstIdx < 0) return g;
      const copia = [...g.vinetas];
      const [movida] = copia.splice(srcIdx, 1);
      copia.splice(dstIdx, 0, movida);
      return { ...g, vinetas: copia };
    });
    this.updateDraft(grupos);
  }

  // Ajusta la altura del textarea al contenido para que el texto largo
  // se vea en varias líneas sin recorte.
  autogrow(el: HTMLTextAreaElement): void {
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }
}
