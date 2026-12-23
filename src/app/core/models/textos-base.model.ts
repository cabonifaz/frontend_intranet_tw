export interface TextoBaseListaItem {
  idTextoBase:     number;
  codigoCorto:     string;
  tipoCategoria:   string;
  tipoCategoriaLabel: string;
  nombre:          string;
  textoClausula:   string;
  estado:          string;
  esPredeterminado: boolean;
  esNegritaPorDefecto: boolean;
  fechaCreacion:   string;
  usuarioCreador:  string;
}

export interface TextoBaseDetalle extends TextoBaseListaItem {
  seccionDossier:   string;
  ordenAparicion:   number;
  nivelSangria:     string;

  // Aplicabilidad
  aplicaTodosServicios:       boolean;
  aplicaCalibracionLab:       boolean;
  aplicaCalibracionPlanta:    boolean;
  aplicaMantenimiento:        boolean;
  aplicaVentaSuministros:     boolean;

  // Visibilidad por perfil
  visibleGestoresComerciales: boolean;
  visibleTecnicosMetrologos:  boolean;
  visibleSupervisores:        boolean;

  // Auditoría
  propuestasAsociadas: number;
}

export interface TextosBasePaginado {
  items: TextoBaseListaItem[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface GuardarTextoBaseRequest {
  idTextoBase:      number;
  codigoCorto:      string;
  tipoCategoria:    string;
  nombre:           string;
  textoClausula:    string;
  seccionDossier:   string;
  ordenAparicion:   number;
  nivelSangria:     string;
  esPredeterminado: boolean;
  esNegritaPorDefecto: boolean;
  activo:           boolean;

  aplicaTodosServicios:       boolean;
  aplicaCalibracionLab:       boolean;
  aplicaCalibracionPlanta:    boolean;
  aplicaMantenimiento:        boolean;
  aplicaVentaSuministros:     boolean;

  visibleGestoresComerciales: boolean;
  visibleTecnicosMetrologos:  boolean;
  visibleSupervisores:        boolean;

  guardarComoBorrador:        boolean;
}

export interface CambiarEstadoTextoBaseRequest {
  idTextoBase: number;
  estado: string;
}

// Catálogos estáticos

export interface CategoriaTextoBase {
  value: string;
  label: string;
}

export const CATEGORIAS_TEXTO_BASE: CategoriaTextoBase[] = [
  // Propuesta — ya en uso
  { value: 'propuesta_detalle',              label: 'Propuesta · Detalle' },
  { value: 'propuesta_recomendaciones',      label: 'Propuesta · Recomendaciones' },
  { value: 'propuesta_condiciones',          label: 'Propuesta · Condiciones Comerciales' },
  { value: 'propuesta_suministros_cliente',  label: 'Propuesta · Suministros a cargo del Cliente' },
  // Propuesta — Fase A (saludo PDF + correos envío/reenvío al cliente)
  { value: 'propuesta_saludo',               label: 'Propuesta · Saludo (PDF)' },
  { value: 'propuesta_correo_envio',         label: 'Propuesta · Correo de envío' },
  { value: 'propuesta_correo_reenvio',       label: 'Propuesta · Correo de reenvío' },
  // M17 Certificados Metrología — Fase B
  { value: 'certificado_correo_envio',       label: 'Certificado · Correo de envío al cliente' },
  // M10 SSOMA — Fase C
  { value: 'ssoma_correo_envio',             label: 'SSOMA · Correo de envío de expediente' },
  { value: 'ssoma_correo_vencimiento',       label: 'SSOMA · Correo de recordatorio de vencimiento' },
  // Móvil — Fase D (constancia de servicio + recepción OM)
  { value: 'constancia_correo_envio',        label: 'Móvil · Correo de constancia de servicio' },
  { value: 'constancia_pdf_cuerpo',          label: 'Móvil · Cuerpo PDF de constancia de servicio' },
  { value: 'recepcion_om_correo',            label: 'Móvil · Correo de recepción de equipo OM' },
];

export interface SeccionDossier {
  value: string;
  label: string;
}

export const SECCIONES_DOSSIER: SeccionDossier[] = [
  { value: 'cap1', label: 'Capítulo I: Presentación y Alcance' },
  { value: 'cap2', label: 'Capítulo II: Metodología Técnica' },
  { value: 'cap3', label: 'Capítulo III: Cronograma y Ejecución' },
  { value: 'cap4', label: 'Capítulo IV: Aspectos Comerciales' },
  { value: 'cap5', label: 'Capítulo V: Requerimientos Previos y Logística' },
  { value: 'cap6', label: 'Capítulo VI: Anexos Técnicos' },
];

export interface NivelSangria {
  value: string;
  label: string;
}

export const NIVELES_SANGRIA: NivelSangria[] = [
  { value: 'estandar',       label: 'Párrafo Estándar (Sin sangría)' },
  { value: 'primer_nivel',   label: 'Primer Nivel (Sangría 1cm)' },
  { value: 'segundo_nivel',  label: 'Segundo Nivel (Sangría 2cm)' },
  { value: 'vineta',         label: 'Viñeta / Bullet' },
];

// Variables insertables en el editor
export interface VariableInsertable {
  token: string;
  descripcion: string;
}

export const VARIABLES_INSERTABLES: VariableInsertable[] = [
  { token: '{Cliente}',   descripcion: 'Razón social del cliente' },
  { token: '{RUC}',       descripcion: 'RUC del cliente' },
  { token: '{Fecha}',     descripcion: 'Fecha de emisión' },
  { token: '{Propuesta}', descripcion: 'Número de propuesta' },
];
