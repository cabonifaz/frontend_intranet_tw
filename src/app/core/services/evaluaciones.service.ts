import { Injectable } from '@angular/core';
import {
  BandejaEvaluacionesRespuesta,
  DetalleEvaluacion,
  EquipoClienteOpcion,
  EstadoEvaluacion,
  FilaBandejaEvaluacion,
  FiltrosBandejaEvaluaciones,
  KpisBandejaEvaluaciones,
  RegistrarEvaluacionPeticion,
  RqElegibleParaEvaluacion,
  TecnicoDisponibleOpcion,
} from '../models/evaluaciones.model';

/**
 * Módulo 18 Evaluaciones de Servicio Técnico — cliente HTTP (MOCK).
 *
 * Hoy devuelve datos hardcodeados para validar visualmente las 3 HUs mientras
 * Bryan todavía no entrega el back. Cuando esté listo, se reemplazan los
 * métodos por llamadas HTTP contra `/api/evaluaciones` manteniendo las firmas.
 *
 * Refinamiento 21-dic: la ficha ahora programa (fecha + técnicos + equipos),
 * y la Evaluación NO pasa por Mód 8 — al emitir va directo al móvil del técnico.
 */
@Injectable({ providedIn: 'root' })
export class EvaluacionesService {

  // ─── Mocks: Técnicos de Servicio Técnico ────────────────────────────────

  private readonly mockTecnicos: TecnicoDisponibleOpcion[] = [
    { idUsuario: 11, nombre: 'Pedro Ramos',   cargo: 'Técnico de campo' },
    { idUsuario: 12, nombre: 'Carlos Rios',   cargo: 'Técnico de campo' },
    { idUsuario: 13, nombre: 'Luis Herrera',  cargo: 'Técnico de campo' },
    { idUsuario: 14, nombre: 'Jorge Castillo', cargo: 'Supervisor Técnico' },
  ];

  // ─── Mocks: Equipos del cliente ─────────────────────────────────────────
  // Indexados por idCliente — el selector de la ficha los pide por cliente.

  private readonly mockEquiposPorCliente: Record<number, EquipoClienteOpcion[]> = {
    1: [
      { idEquipo: 2001, numero: 'EQ-TW-2026-0101', nombre: 'Balanza de camión 60 t', tipo: 'Balanza de camión',
        marca: 'METTLER TOLEDO', modelo: 'VTS-60', serie: 'VTS60-ANT-01',
        idSede: 11, sede: 'Mina Antamina - Tajo abierto' },
      { idEquipo: 2002, numero: 'EQ-TW-2026-0102', nombre: 'Balanza de plataforma 1 t', tipo: 'Balanza de plataforma',
        marca: 'OHAUS', modelo: 'T31P', serie: 'T31P-ANT-04',
        idSede: 11, sede: 'Mina Antamina - Tajo abierto' },
      { idEquipo: 2003, numero: 'EQ-TW-2026-0103', nombre: 'Indicador de pesaje', tipo: 'Indicador',
        marca: 'METTLER TOLEDO', modelo: 'IND570', serie: 'IND570-ANT-02',
        idSede: 12, sede: 'Puerto Punta Lobitos' },
    ],
    2: [
      { idEquipo: 2101, numero: 'EQ-TW-2026-0201', nombre: 'Balanza industrial 300 kg', tipo: 'Balanza industrial',
        marca: 'OHAUS', modelo: 'Defender 3000', serie: 'DEF3-VAL-01',
        idSede: 21, sede: 'Sede Callao Norte' },
      { idEquipo: 2102, numero: 'EQ-TW-2026-0202', nombre: 'Balanza de precisión 5 kg', tipo: 'Balanza de precisión',
        marca: 'METTLER TOLEDO', modelo: 'XP5003S', serie: 'XP5-VAL-03',
        idSede: 22, sede: 'Sede Oquendo' },
    ],
    3: [
      { idEquipo: 2201, numero: 'EQ-TW-2026-0301', nombre: 'Celdas de carga puente', tipo: 'Celda de carga',
        marca: 'FLINTEC', modelo: 'RC3', serie: 'RC3-UNA-01',
        idSede: 31, sede: 'Planta Atocongo' },
    ],
    4: [],
    5: [],
  };

  // ─── Mocks: Filas de la bandeja ─────────────────────────────────────────

  private readonly mockFilas: FilaBandejaEvaluacion[] = [
    {
      idEvaluacion: 1, numeroEvaluacion: 'EV-0001-2026',
      idRq: 101, numeroRq: 'RQ-0038-2026',
      idCliente: 1, cliente: 'COMPAÑIA MINERA ANTAMINA S.A.', ruc: '20330262428',
      idSede: 11, nombreSede: 'Mina Antamina - Tajo abierto',
      cantidadEquipos: 2, recojoEquipos: false,
      idTecnico: 11, tecnico: 'Pedro Ramos',
      idTecnicoApoyo: 13, tecnicoApoyo: 'Luis Herrera',
      fechaEvaluacion: '2026-12-23',
      estado: 'programada',
      fechaEmision: '2026-12-19',
    },
    {
      idEvaluacion: 2, numeroEvaluacion: 'EV-0002-2026',
      idRq: 102, numeroRq: 'RQ-0041-2026',
      idCliente: 2, cliente: 'VALERO PERU S.A.C.', ruc: '20513251506',
      idSede: 21, nombreSede: 'Sede Callao Norte',
      cantidadEquipos: 1, recojoEquipos: true,
      idTecnico: 12, tecnico: 'Carlos Rios',
      idTecnicoApoyo: null, tecnicoApoyo: null,
      fechaEvaluacion: '2026-12-26',
      estado: 'programada',
      fechaEmision: '2026-12-20',
    },
    {
      idEvaluacion: 3, numeroEvaluacion: 'EV-0003-2026',
      idRq: 103, numeroRq: 'RQ-0042-2026',
      idCliente: 3, cliente: 'UNACEM S.A.A.', ruc: '20100010217',
      idSede: 31, nombreSede: 'Planta Atocongo',
      cantidadEquipos: 1, recojoEquipos: false,
      idTecnico: 12, tecnico: 'Carlos Rios',
      idTecnicoApoyo: null, tecnicoApoyo: null,
      fechaEvaluacion: '2026-12-26',
      estado: 'en_ejecucion',
      fechaEmision: '2026-12-18',
    },
    {
      idEvaluacion: 4, numeroEvaluacion: 'EV-0004-2026',
      idRq: 104, numeroRq: 'RQ-0045-2026',
      idCliente: 4, cliente: 'SOCIEDAD MINERA CERRO VERDE S.A.A.', ruc: '20100070970',
      idSede: 41, nombreSede: 'Mina Cerro Verde',
      cantidadEquipos: 3, recojoEquipos: false,
      idTecnico: 11, tecnico: 'Pedro Ramos',
      idTecnicoApoyo: null, tecnicoApoyo: null,
      fechaEvaluacion: '2026-12-22',
      estado: 'en_ejecucion',
      fechaEmision: '2026-12-17',
    },
    {
      idEvaluacion: 5, numeroEvaluacion: 'EV-0005-2026',
      idRq: 105, numeroRq: 'RQ-0046-2026',
      idCliente: 5, cliente: 'Tottus Industria', ruc: '20100246768',
      idSede: 51, nombreSede: 'Centro de Distribución Lima',
      cantidadEquipos: 1, recojoEquipos: true,
      idTecnico: 12, tecnico: 'Carlos Rios',
      idTecnicoApoyo: null, tecnicoApoyo: null,
      fechaEvaluacion: '2026-12-15',
      estado: 'finalizada',
      fechaEmision: '2026-12-10',
    },
  ];

  private readonly mockRqsElegibles: RqElegibleParaEvaluacion[] = [
    {
      idRq: 110, numeroRq: 'RQ-0050-2026', fechaRq: '2026-12-20',
      idCliente: 1, cliente: 'COMPAÑIA MINERA ANTAMINA S.A.', ruc: '20330262428',
      descripcionCliente: 'Balanza de camión marca peso errático desde el martes pasado. Solicitan diagnóstico técnico para decidir reparación o reemplazo del equipo.',
      fechaSolicitada: '2026-12-26',
      idComercial: 1, comercial: 'Ivan Perez',
      sedes: [
        { idSede: 11, nombre: 'Mina Antamina - Tajo abierto', direccion: 'Km 47 carretera Huari-Chavín, Ancash', ciudad: 'Ancash' },
        { idSede: 12, nombre: 'Puerto Punta Lobitos',         direccion: 'Puerto Punta Lobitos, Huarmey',          ciudad: 'Huarmey' },
      ],
    },
    {
      idRq: 111, numeroRq: 'RQ-0051-2026', fechaRq: '2026-12-21',
      idCliente: 2, cliente: 'VALERO PERU S.A.C.', ruc: '20513251506',
      descripcionCliente: 'Indicador de pesaje presenta lecturas erráticas; requerimos evaluación técnica previa para cotización de servicio.',
      fechaSolicitada: null,
      idComercial: 1, comercial: 'Ivan Perez',
      sedes: [
        { idSede: 21, nombre: 'Sede Callao Norte', direccion: 'Avenida Nestor Gambetta 1234, Callao', ciudad: 'Callao' },
        { idSede: 22, nombre: 'Sede Oquendo',      direccion: 'Avenida Coronel Nestor Gambetta',      ciudad: 'Callao' },
      ],
    },
  ];

  // ─── HU-103 Bandeja ─────────────────────────────────────────────────────

  async obtenerBandeja(filtros: FiltrosBandejaEvaluaciones): Promise<BandejaEvaluacionesRespuesta> {
    await this.simularLatencia();

    let filas = [...this.mockFilas];

    if (filtros.q) {
      const q = filtros.q.toLowerCase();
      filas = filas.filter(f =>
        f.numeroEvaluacion.toLowerCase().includes(q)
        || f.cliente.toLowerCase().includes(q)
        || f.ruc.includes(q)
        || f.numeroRq.toLowerCase().includes(q)
        || (f.tecnico ?? '').toLowerCase().includes(q),
      );
    }
    if (filtros.estado && filtros.estado !== 'todos') {
      filas = filas.filter(f => f.estado === filtros.estado);
    }
    if (filtros.idTecnico != null) {
      filas = filas.filter(f => f.idTecnico === filtros.idTecnico || f.idTecnicoApoyo === filtros.idTecnico);
    }
    if (filtros.recojo != null) {
      filas = filas.filter(f => f.recojoEquipos === filtros.recojo);
    }
    if (filtros.desde) filas = filas.filter(f => f.fechaEvaluacion >= filtros.desde!);
    if (filtros.hasta) filas = filas.filter(f => f.fechaEvaluacion <= filtros.hasta!);

    const kpis = this.calcularKpis(this.mockFilas);

    const total = filas.length;
    const inicio = (filtros.pagina - 1) * filtros.porPagina;
    const fin    = inicio + filtros.porPagina;
    const pageFilas = filas.slice(inicio, fin);

    return {
      kpis,
      filas: pageFilas,
      total,
      pagina: filtros.pagina,
      porPagina: filtros.porPagina,
    };
  }

  private calcularKpis(filas: FilaBandejaEvaluacion[]): KpisBandejaEvaluaciones {
    const mesActual = new Date().getMonth();
    const anioActual = new Date().getFullYear();
    return {
      programadas:    filas.filter(f => f.estado === 'programada').length,
      enEjecucion:    filas.filter(f => f.estado === 'en_ejecucion').length,
      finalizadas:    filas.filter(f => f.estado === 'finalizada').length,
      esteMesTotales: filas.filter(f => {
        const d = new Date(f.fechaEmision);
        return d.getMonth() === mesActual && d.getFullYear() === anioActual;
      }).length,
    };
  }

  // ─── HU-102 Registrar ───────────────────────────────────────────────────

  async obtenerRqsElegibles(q?: string | null): Promise<RqElegibleParaEvaluacion[]> {
    await this.simularLatencia();
    if (!q) return this.mockRqsElegibles;
    const qLower = q.toLowerCase();
    return this.mockRqsElegibles.filter(r =>
      r.numeroRq.toLowerCase().includes(qLower)
      || r.cliente.toLowerCase().includes(qLower)
      || r.ruc.includes(qLower),
    );
  }

  async obtenerEquiposDelCliente(idCliente: number): Promise<EquipoClienteOpcion[]> {
    await this.simularLatencia();
    return this.mockEquiposPorCliente[idCliente] ?? [];
  }

  async obtenerTecnicosDisponibles(): Promise<TecnicoDisponibleOpcion[]> {
    await this.simularLatencia();
    return this.mockTecnicos;
  }

  async registrar(payload: RegistrarEvaluacionPeticion): Promise<{ idEvaluacion: number; numeroEvaluacion: string; estado: EstadoEvaluacion }> {
    await this.simularLatencia();
    const nuevo = this.mockFilas.length + 1;
    const numero = `EV-${String(nuevo).padStart(4, '0')}-2026`;
    return {
      idEvaluacion: nuevo,
      numeroEvaluacion: numero,
      estado: payload.emitir ? 'programada' : 'borrador',
    };
  }

  // ─── HU-104 Detalle ─────────────────────────────────────────────────────

  async obtenerDetalle(idEvaluacion: number): Promise<DetalleEvaluacion> {
    await this.simularLatencia();
    const fila = this.mockFilas.find(f => f.idEvaluacion === idEvaluacion) ?? this.mockFilas[0];

    const equiposCliente = this.mockEquiposPorCliente[fila.idCliente] ?? [];
    const equipos = equiposCliente.slice(0, fila.cantidadEquipos).map(e => ({
      idEquipo: e.idEquipo, numero: e.numero, nombre: e.nombre,
      tipo: e.tipo, marca: e.marca, modelo: e.modelo, serie: e.serie,
    }));

    return {
      resumen: {
        idEvaluacion:     fila.idEvaluacion,
        numeroEvaluacion: fila.numeroEvaluacion,
        estado:           fila.estado,
        recojoEquipos:    fila.recojoEquipos,
        idCliente:        fila.idCliente,
        cliente:          fila.cliente,
        ruc:              fila.ruc,
        idSede:           fila.idSede,
        sede:             fila.nombreSede,
        direccionSede:    'Dirección registrada de la sede',
        idContacto:       null,
        contacto:         'Ing. Jorge Ruiz',
        contactoCorreo:   'jorge.ruiz@cliente.com',
        contactoTelefono: '987 111 222',
        idComercial:      1,
        comercial:        'Ivan Perez',
        fechaEmision:     fila.fechaEmision,
        fechaEvaluacion:  fila.fechaEvaluacion,
        fechaInicioEjecucion: fila.estado === 'en_ejecucion' || fila.estado === 'finalizada' ? '2026-12-22T09:05:00' : null,
        fechaFinalizada:  fila.estado === 'finalizada' ? '2026-12-16' : null,
      },
      rqOrigen: {
        idRq:                    fila.idRq,
        numeroRq:                fila.numeroRq,
        fechaRq:                 '2026-12-15',
        descripcionCliente:      'Equipos presentan lecturas inconsistentes en los últimos días. Se solicita evaluación técnica para determinar si corresponde reparación o reemplazo.',
        fechaSolicitadaCliente:  null,
        idComercial:             1,
        comercial:               'Ivan Perez',
      },
      equipos,
      programacion: {
        fechaEvaluacion:  fila.fechaEvaluacion,
        idTecnico:        fila.idTecnico!,
        tecnico:          fila.tecnico!,
        idTecnicoApoyo:   fila.idTecnicoApoyo ?? null,
        tecnicoApoyo:     fila.tecnicoApoyo ?? null,
      },
      informe: {
        disponible: fila.estado === 'finalizada',
        mensaje:    fila.estado === 'finalizada'
          ? undefined
          : 'El informe estará disponible una vez el técnico cierre la visita en la app móvil. Campos exactos pendientes de refinamiento con Mód 12 Revisión de Informes.',
      },
      documentos: [
        { idDoc: 1, nombre: 'foto-equipo-1.jpg',  tipo: 'foto',   tamanoBytes: 245_000, subidoPor: 'Ivan Perez', subidoEn: '2026-12-15T10:20:00' },
        { idDoc: 2, nombre: 'foto-equipo-2.jpg',  tipo: 'foto',   tamanoBytes: 312_000, subidoPor: 'Ivan Perez', subidoEn: '2026-12-15T10:20:30' },
        { idDoc: 3, nombre: 'manual-balanza.pdf', tipo: 'manual', tamanoBytes: 1_250_000, subidoPor: 'Ivan Perez', subidoEn: '2026-12-15T10:21:00' },
      ],
      historial: [
        { fecha: fila.fechaEmision + 'T10:00:00', tipo: 'emitida',
          descripcion: `Evaluación emitida y programada para ${fila.fechaEvaluacion} con ${fila.tecnico}.`,
          usuario: 'Carlos Rios' },
        ...(fila.estado === 'en_ejecucion' || fila.estado === 'finalizada' ? [
          { fecha: '2026-12-22T09:05:00', tipo: 'en_ejecucion' as const,
            descripcion: `${fila.tecnico} inició la visita en la app móvil.`,
            usuario: fila.tecnico },
        ] : []),
        ...(fila.estado === 'finalizada' ? [
          { fecha: '2026-12-22T15:40:00', tipo: 'informe_subido' as const,
            descripcion: 'Informe de evaluación subido desde la app móvil.',
            usuario: fila.tecnico },
          { fecha: '2026-12-22T15:40:30', tipo: 'finalizada' as const,
            descripcion: 'Evaluación cerrada.',
            usuario: 'Sistema' },
        ] : []),
      ],
      observacionesInternas: 'Cliente mencionó que la balanza fue impactada por un montacargas hace 2 semanas.',
    };
  }

  // ─── Utilidades ─────────────────────────────────────────────────────────

  private simularLatencia(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 150));
  }
}
