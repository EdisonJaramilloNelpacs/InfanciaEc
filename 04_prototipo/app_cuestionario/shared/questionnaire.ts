import type { Answers, Option, Question, SectionId } from './types.ts'

// Source: 00_gestion/Preguntas Area focal/2026-12-11_F1_formulario-grupos-focales_v03.docx
// F3 is split in two screens (region and zone); the wording of every other question is unchanged.
export const QUESTIONNAIRE_VERSION = 'v03'

export const SECTIONS: Record<SectionId, string> = {
  ficha: 'Usted y su familia',
  app: 'La aplicación InfanciaEc',
  general: 'Su día a día',
  grupo: 'Su hijo o hija',
}

const o = (id: string, label: string, extra: Partial<Option> = {}): Option => ({ id, label, ...extra })
const other = (label = 'Otro') => o('otro', label, { specify: true })

const chose = (answers: Answers, question: string, ...ids: string[]) =>
  ids.some((id) => answers[question]?.selected?.includes(id))

const knowsApp = (a: Answers) => chose(a, 'I1', 'la_usa', 'la_dejo', 'nunca_instalo')
const installedApp = (a: Answers) => chose(a, 'I1', 'la_usa', 'la_dejo')
const isGroupA = (a: Answers) => chose(a, 'F1', '0_6m', '7_12m', '13_23m')
const isGroupB = (a: Answers) => chose(a, 'F1', '2_3a', '4_6a')

export const QUESTIONS: Question[] = [
  {
    id: 'F1', section: 'ficha', kind: 'single', required: true,
    text: '¿Qué edad tiene su hijo o hija?',
    options: [
      o('0_6m', '0 a 6 meses'),
      o('7_12m', '7 a 12 meses'),
      o('13_23m', '13 a 23 meses'),
      o('2_3a', '2 a 3 años (24 a 47 meses)'),
      o('4_6a', '4 a 6 años'),
    ],
  },
  {
    id: 'F2', section: 'ficha', kind: 'single',
    text: '¿Cuál es su relación con la niña o el niño?',
    options: [
      o('madre', 'Madre'),
      o('padre', 'Padre'),
      o('abuelos', 'Abuela o abuelo'),
      o('otro_familiar', 'Otro familiar'),
      o('otro_cuidador', 'Otro cuidador'),
    ],
  },
  {
    id: 'F3a', section: 'ficha', kind: 'single',
    text: '¿En qué región vive?',
    options: [
      o('costa', 'Costa'),
      o('sierra', 'Sierra'),
      o('amazonia', 'Amazonía'),
      o('insular', 'Región Insular (Galápagos)'),
    ],
  },
  {
    id: 'F3b', section: 'ficha', kind: 'single',
    text: '¿En qué tipo de zona vive?',
    options: [o('urbana', 'Urbana'), o('rural', 'Rural')],
  },
  {
    id: 'F4', section: 'ficha', kind: 'single',
    text: '¿En qué idioma prefiere recibir información?',
    options: [o('espanol', 'Español'), o('kichwa', 'Kichwa'), o('ambos', 'Ambos'), other()],
  },

  {
    id: 'I1', section: 'app', kind: 'single', required: true,
    text: '¿Conoce la aplicación InfanciaEc?',
    options: [
      o('la_usa', 'Sí, la tengo instalada y la uso'),
      o('la_dejo', 'Sí, la instalé, pero ya no la uso'),
      o('nunca_instalo', 'Sí, la conozco, pero nunca la instalé'),
      o('no_conoce', 'No la conozco'),
    ],
  },
  {
    id: 'I2', section: 'app', kind: 'multiple', when: knowsApp,
    text: '¿Cómo se enteró de la aplicación?',
    options: [
      o('educadora', 'Educadora o promotora'),
      o('centro_salud', 'Centro de salud'),
      o('familiares', 'Familiares o amistades'),
      o('redes', 'Redes sociales'),
      o('tienda', 'Tienda de aplicaciones (Play Store o App Store)'),
      other(),
    ],
  },
  {
    id: 'I3', section: 'app', kind: 'single', when: installedApp,
    text: '¿Con qué frecuencia usa, o usaba, la aplicación?',
    options: [
      o('varias_semana', 'Varias veces por semana'),
      o('una_semana', 'Una vez por semana'),
      o('una_mes', 'Una vez al mes o menos'),
      o('una_o_dos', 'Solo la abrí una o dos veces'),
    ],
  },
  {
    id: 'I4', section: 'app', kind: 'multiple', when: installedApp,
    text: '¿Para qué usa, o usaba, la aplicación?',
    options: [
      o('consejos', 'Ver consejos sobre el cuidado'),
      o('proximo_control', 'Revisar el próximo control o vacuna'),
      o('registrar_control', 'Registrar un control (peso y talla)'),
      o('buscar_centro', 'Buscar un centro de atención'),
      o('desarrollo', 'Seguir el desarrollo por edad'),
      other(),
    ],
  },
  {
    id: 'I5', section: 'app', kind: 'multiple', when: installedApp,
    text: '¿Qué le ha resultado difícil o confuso al usar la aplicación?',
    options: [
      o('ingresar', 'Crear la cuenta o ingresar'),
      o('encontrar', 'Encontrar lo que busco'),
      o('entender_textos', 'Entender los textos o las palabras'),
      o('letras_botones', 'Leer letras o tocar botones pequeños'),
      o('registrar', 'Registrar los datos de un control'),
      o('aviso_control', 'Entender el aviso del próximo control'),
      o('lenta', 'Que se cierre o vaya lenta'),
      o('datos_espacio', 'Que use muchos datos o espacio'),
      o('nada', 'Nada', { exclusive: true }),
      other(),
    ],
  },
  {
    id: 'I6', section: 'app', kind: 'single', when: installedApp,
    text: 'En general, ¿qué tan fácil le resulta usar la aplicación?',
    options: [
      o('muy_facil', 'Muy fácil'),
      o('facil', 'Fácil'),
      o('neutral', 'Ni fácil ni difícil'),
      o('dificil', 'Difícil'),
      o('muy_dificil', 'Muy difícil'),
    ],
  },
  {
    id: 'I7', section: 'app', kind: 'text', when: installedApp,
    text: '¿Alguna vez buscó algo en la aplicación y no lo encontró? ¿Qué buscaba?',
  },
  {
    id: 'I8', section: 'app', kind: 'multiple', when: (a) => chose(a, 'I1', 'la_dejo'),
    text: '¿Por qué dejó de usar la aplicación?',
    options: [
      o('no_util', 'No encontraba información útil'),
      o('dificil', 'Era difícil de usar'),
      o('espacio', 'Ocupaba mucho espacio'),
      o('internet', 'Necesitaba internet'),
      o('contrasena', 'No pude ingresar u olvidé la contraseña'),
      o('cambio_telefono', 'Cambié o perdí el teléfono'),
      o('crecio', 'Mi hijo o hija creció y ya no me servía'),
      other(),
    ],
  },
  {
    id: 'I9', section: 'app', kind: 'multiple', when: (a) => chose(a, 'I1', 'nunca_instalo'),
    text: '¿Por qué no instaló la aplicación?',
    options: [
      o('espacio', 'No tengo espacio en el teléfono'),
      o('no_sabia', 'No sabía para qué servía'),
      o('internet', 'No tengo internet o datos'),
      o('mis_datos', 'No quiero registrar mis datos'),
      o('no_se_instalar', 'No sé cómo instalarla'),
      other(),
    ],
  },
  {
    id: 'I10', section: 'app', kind: 'text', when: knowsApp,
    text: '¿Qué le cambiaría o le agregaría a la aplicación?',
  },

  {
    id: 'G1', section: 'general', kind: 'single',
    text: '¿Qué tipo de teléfono usa en el día a día?',
    options: [
      o('android', 'Android (Samsung, Xiaomi, Motorola, Huawei u otro)'),
      o('iphone', 'iPhone'),
      o('basico', 'Teléfono básico, sin aplicaciones'),
      o('sin_telefono', 'No tengo teléfono'),
    ],
  },
  {
    id: 'G2', section: 'general', kind: 'multiple',
    // People without a phone have no phone problems to report.
    when: (a) => !chose(a, 'G1', 'sin_telefono'),
    text: '¿Cuáles de estas situaciones le pasan con su teléfono?',
    options: [
      o('compartido', 'Lo comparto con otra persona'),
      o('memoria', 'Se llena la memoria y tengo que borrar fotos o aplicaciones'),
      o('sin_saldo', 'Me quedo sin saldo o sin datos'),
      o('sin_senal', 'No tengo señal donde vivo'),
      o('sin_luz', 'Se corta la luz y no puedo cargarlo'),
      o('ninguna', 'Ninguna', { exclusive: true }),
    ],
  },
  {
    id: 'G3', section: 'general', kind: 'multiple',
    text: '¿Cómo se conecta a internet normalmente?',
    options: [
      o('recargas', 'Datos móviles con recargas'),
      o('plan', 'Plan de datos mensual'),
      o('wifi_casa', 'Wifi en casa'),
      o('wifi_otro', 'Wifi en otro lugar (trabajo, vecinos, centro de salud, lugares públicos)'),
      o('sin_conexion', 'No tengo conexión', { exclusive: true }),
    ],
  },
  {
    id: 'G4', section: 'general', kind: 'multiple',
    text: '¿Qué aplicaciones usa con frecuencia?',
    options: [
      o('whatsapp', 'WhatsApp'),
      o('facebook', 'Facebook'),
      o('tiktok', 'TikTok'),
      o('youtube', 'YouTube'),
      o('instagram', 'Instagram'),
      o('banco', 'Aplicaciones del banco'),
      o('salud', 'Aplicaciones de salud'),
      o('ninguna', 'Ninguna', { exclusive: true }),
      other('Otra'),
    ],
  },
  {
    id: 'G5', section: 'general', kind: 'multiple',
    text: '¿Cómo prefiere recibir consejos sobre el cuidado de su hijo o hija?',
    options: [
      o('textos', 'Leyendo textos cortos'),
      o('audios', 'Escuchando audios'),
      o('videos', 'Viendo videos'),
      o('imagenes', 'Viendo imágenes o ilustraciones'),
      o('hablando', 'Hablando con alguien'),
    ],
  },
  {
    id: 'G6', section: 'general', kind: 'single',
    text: 'Cuando tiene una duda sobre la salud o la alimentación de su hijo o hija, ¿a quién acude primero?',
    options: [
      o('medico', 'Médico o centro de salud'),
      o('educadora', 'Educadora o promotora'),
      o('familiares', 'Familiares'),
      o('partera', 'Partera o sabedor tradicional'),
      o('internet', 'Internet o redes sociales'),
      o('farmacia', 'Farmacia'),
      other(),
    ],
  },
  {
    id: 'G7', section: 'general', kind: 'multiple',
    text: '¿Dónde guarda la información de controles, vacunas, peso y talla de su hijo o hija?',
    options: [
      o('carne', 'Carné de salud en papel'),
      o('fotos', 'Fotos en el teléfono'),
      o('cuaderno', 'Cuaderno propio'),
      o('infanciaec', 'En la aplicación InfanciaEc'),
      o('no_guarda', 'No la guardo', { exclusive: true }),
      other(),
    ],
  },
  {
    id: 'G8', section: 'general', kind: 'single',
    text: '¿Qué recordatorio le serviría más para no olvidar las citas médicas?',
    options: [
      o('notificacion', 'Notificación en el teléfono'),
      o('sms', 'Mensaje de texto (SMS)'),
      o('whatsapp', 'Mensaje de WhatsApp'),
      o('llamada', 'Llamada telefónica'),
      o('aviso_personal', 'Aviso de la educadora o del centro de salud'),
    ],
  },
  {
    id: 'G9', section: 'general', kind: 'text',
    text: '¿Qué le preocuparía de registrar los datos de su hijo o hija en una aplicación?',
  },
  {
    id: 'G10', section: 'general', kind: 'text',
    text: 'Si una aplicación pudiera ayudarle con una sola cosa sobre el cuidado de su hijo o hija, ¿qué sería?',
  },

  {
    id: 'A1', section: 'grupo', kind: 'text', when: isGroupA,
    text: 'Como su bebé todavía no habla, ¿cómo se da cuenta de que está enfermo o de que algo no está bien?',
  },
  {
    id: 'A2', section: 'grupo', kind: 'multiple', when: isGroupA,
    text: '¿Qué ha sido lo más difícil de la alimentación de su bebé?',
    options: [
      o('leche', 'Tener suficiente leche'),
      o('agarre', 'Que el bebé se agarre bien al pecho'),
      o('trabajo', 'Dar de lactar al volver al trabajo'),
      o('satisfecho', 'Saber si el bebé quedó satisfecho'),
      o('otros_alimentos', 'Empezar con otros alimentos'),
      o('cantidad', 'Saber qué cantidad darle'),
      o('ninguna', 'Ninguna', { exclusive: true }),
      other(),
    ],
  },
  {
    id: 'A3', section: 'grupo', kind: 'single', when: isGroupA,
    text: '¿Qué tan claro tiene si su bebé avanza bien para su edad (sentarse, gatear, balbucear)?',
    options: [
      o('muy', 'Muy claro'),
      o('algo', 'Algo claro'),
      o('poco', 'Poco claro'),
      o('nada', 'Nada claro'),
    ],
  },
  {
    id: 'A4', section: 'grupo', kind: 'single', when: isGroupA,
    text: 'Cuando en el centro de salud le dicen el peso y la talla de su bebé, ¿le queda claro si está bien?',
    options: [
      o('siempre', 'Sí, siempre'),
      o('a_veces', 'A veces'),
      o('no', 'No'),
      o('no_explican', 'No me lo explican'),
    ],
  },

  {
    id: 'B1', section: 'grupo', kind: 'multiple', when: isGroupB,
    text: '¿Qué es lo más difícil de la alimentación de su hijo o hija?',
    options: [
      o('no_quiere', 'No quiere comer'),
      o('pocas_frutas', 'Come pocas frutas y verduras'),
      o('golosinas', 'Pide golosinas o comida chatarra'),
      o('fuera', 'Come fuera de casa (escuela, familiares)'),
      o('cantidad', 'No sé qué cantidad darle'),
      o('tiempo', 'No tengo tiempo para cocinar'),
      o('ninguna', 'Ninguna', { exclusive: true }),
      other(),
    ],
  },
  {
    id: 'B2', section: 'grupo', kind: 'multiple', when: isGroupB,
    text: '¿Qué le preocupa del desarrollo de su hijo o hija?',
    options: [
      o('habla', 'Habla poco o no se le entiende'),
      o('aprender', 'Le cuesta aprender cosas nuevas'),
      o('conducta', 'Su comportamiento (rabietas, berrinches)'),
      o('relacion', 'Cómo se relaciona con otros niños'),
      o('pantallas', 'El tiempo que pasa frente a pantallas'),
      o('escuela', 'Su preparación para la escuela'),
      o('nada', 'Nada', { exclusive: true }),
      other(),
    ],
  },
  {
    id: 'B3', section: 'grupo', kind: 'multiple', when: isGroupB,
    text: '¿Quién cuida a su hijo o hija durante el día?',
    options: [
      o('yo', 'Yo'),
      o('pareja', 'Mi pareja'),
      o('familiares', 'Abuelos u otros familiares'),
      o('centro_infantil', 'Un centro infantil'),
      o('escuela', 'La escuela (educación inicial)'),
      o('otro_cuidador', 'Otro cuidador'),
    ],
  },
  {
    id: 'B4', section: 'grupo', kind: 'single', when: isGroupB,
    text: 'Desde que su hijo o hija cumplió 2 años, ¿cada cuánto le lleva a un control de salud?',
    options: [
      o('seis_meses', 'Cada 6 meses o con más frecuencia'),
      o('anual', 'Una vez al año'),
      o('enferma', 'Solo cuando se enferma'),
      o('no_llevado', 'No le he llevado'),
    ],
  },
  {
    id: 'B5', section: 'grupo', kind: 'multiple', when: isGroupB,
    text: '¿Qué tipo de ideas le gustaría recibir para hacer con su hijo o hija en casa?',
    options: [
      o('juegos', 'Juegos para aprender'),
      o('canciones', 'Canciones y cuentos'),
      o('aire_libre', 'Actividades al aire libre'),
      o('comer', 'Ideas para la hora de comer'),
      o('sin_pantallas', 'Actividades sin pantallas'),
      other(),
    ],
  },
]

export const groupOf = (answers: Answers) => (isGroupA(answers) ? 'A' : isGroupB(answers) ? 'B' : undefined)
