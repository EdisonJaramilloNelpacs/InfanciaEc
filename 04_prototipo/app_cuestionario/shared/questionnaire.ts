import type { Answers, Condition, Group, Option, Question, SectionId } from './types.ts'

// Source: 00_gestion/Entregables Nelpacs/Final Etapa 1/InfanciaEc_Encuesta_Grupos_Focales_Final_v05.docx, pages 2 to 12.
// Codes match the document. NR ("Prefiero no responder") is the skip button on every screen.
// Items with two answers in one box are split: F1i2, F3a2, I2a, I4a, A1b, A9a to A9c. The team record (page 2) is left out: only the person's answers matter here.
export const QUESTIONNAIRE_VERSION = 'v05'
/** When questions or options change, raise the version and add the previous one here:
    phones can still hold finished surveys made with it. */
/** Its codes meant other questions, so a survey started with it cannot go on. */
export const TRIAL_VERSION = 'v03'
export const OLDER_VERSIONS = [TRIAL_VERSION]

export const SECTIONS: Record<SectionId, string> = {
  ficha: 'Perfil y etapa',
  app: 'Experiencia con InfanciaEc',
  general: 'Teléfono y hábitos de cuidado',
  temas: 'Necesidades y prioridades',
  grupo: 'Su etapa',
}

const o = (id: string, label: string, extra: Partial<Option> = {}): Option => ({ id, label, ...extra })
const other = (label: string, id = 'otro') => o(id, label, { specify: true })
const alone = (id: string, label: string) => o(id, label, { exclusive: true })
const yes = o('si', 'Sí')
const no = o('no', 'No')
const unsure = alone('ns', 'No sé')
const forgot = alone('no_recuerda', 'No recuerdo')
const cannotRate = o('no_valora', 'No puedo valorarlo')
const EASE = [o('1', '1 Muy difícil'), o('2', '2 Difícil'), o('3', '3 Ni fácil ni difícil'), o('4', '4 Fácil'), o('5', '5 Muy fácil'), cannotRate]
// D1 to D9 only.
const NOT_KNOWN = [o('np', 'No llegó a la pantalla'), o('ns', 'No sabe'), o('nc', 'No recuerda')]

const chose = (answers: Answers, question: string, ...ids: string[]) =>
  ids.some((id) => answers[question]?.selected?.includes(id))
const all = (...conditions: Condition[]): Condition => (a) => conditions.every((c) => c(a))

// Profile
const isPregnant: Condition = (a) => chose(a, 'P3a', 'si')
const caresForChild: Condition = (a) => chose(a, 'P3b', 'si')
const ageUnknown: Condition = (a) => caresForChild(a) && !chose(a, 'F1i', '0_5m', '6_11m', '12_23m', '2_3a', '4_6a')
const isTwo: Condition = (a) => chose(a, 'F1i2', '2a')
const isThreeToSix: Condition = (a) => chose(a, 'F1i2', '3a') || chose(a, 'F1i', '4_6a')

// Experience with the app
const knewApp: Condition = (a) => chose(a, 'I1', '1', '2', '3', '4', '5', '7', '8')
const usedApp: Condition = (a) => chose(a, 'I1', '1', '4', '7') || chose(a, 'I1a', 'si')
const stoppedUsing: Condition = (a) => usedApp(a) && (chose(a, 'I1', '2', '4') || chose(a, 'I3', 'ninguno'))
const neverStarted: Condition = (a) => chose(a, 'I1', '3', '5') || chose(a, 'I1a', 'no')
const namedTask: Condition = (a) => Boolean(a.T1?.selected) && !chose(a, 'T1', 'no_recuerda')
const did = (task: string): Condition => (a) => chose(a, 'T1', task)
const readContent: Condition = (a) => chose(a, 'C0', 'reciente', 'antes')

// Common questions
const usesPhone: Condition = (a) => !chose(a, 'U1', 'no_usa')
const hasTopic: Condition = (a) => Boolean(a.N1?.selected) && !chose(a, 'N1', 'ninguno', 'ns')
const hasPriority: Condition = (a) => Boolean(a.N2?.selected) && !chose(a, 'N2', 'sin_preferencia')

const inRoute = (group: Group): Condition => (a) => chose(a, 'F1r', group)
const inAG = inRoute('A-G')
const inAI = inRoute('A-I')
const inB = inRoute('B')

export const QUESTIONS: Question[] = [
  // Page 2. Filter and stage
  {
    id: 'P1', section: 'ficha', kind: 'single', endsIf: (a) => !chose(a, 'P1', 'si'),
    text: '¿Tiene 18 años o más?',
    options: [yes, no, o('no_confirma', 'No se puede confirmar')],
  },
  {
    id: 'P2', section: 'ficha', kind: 'single', endsIf: (a) => !chose(a, 'P2', 'si'),
    text: '¿Vive habitualmente en Ecuador?',
    options: [yes, no, o('no_confirma', 'No se puede confirmar')],
  },
  {
    id: 'P3a', section: 'ficha', kind: 'single',
    text: '¿Está embarazada actualmente?',
    options: [yes, no, o('no_corresponde', 'No corresponde'), unsure],
  },
  {
    id: 'P3b', section: 'ficha', kind: 'single', endsIf: (a) => !isPregnant(a) && !caresForChild(a),
    text: '¿Cuida con regularidad a una niña o un niño de 0 a 6 años?',
    options: [yes, no, unsure],
  },
  {
    id: 'F1g', section: 'ficha', kind: 'single', when: isPregnant,
    text: '¿En qué trimestre de gestación se encuentra?',
    options: [o('primero', 'Primero (meses 1 a 3)'), o('segundo', 'Segundo (meses 4 a 6)'), o('tercero', 'Tercero (meses 7 a 9)'), unsure],
  },
  {
    id: 'F1i', section: 'ficha', kind: 'single', when: caresForChild,
    text: '¿Qué edad tiene la niña o el niño a su cuidado?',
    note: 'Si cuida a varios, elija a quien cumpla años primero.',
    options: [
      o('0_5m', '0 a 5 meses'),
      o('6_11m', '6 a 11 meses'),
      o('12_23m', '12 a 23 meses'),
      o('2_3a', '2 a 3 años'),
      o('4_6a', '4 a 6 años'),
      unsure,
    ],
  },
  {
    id: 'F1i2', section: 'ficha', kind: 'single', when: (a) => chose(a, 'F1i', '2_3a'),
    text: '¿Qué edad cumplida tiene?',
    options: [o('2a', '2 años (24 a 35 meses)'), o('3a', '3 años')],
  },
  {
    id: 'F2', section: 'ficha', kind: 'single', when: caresForChild,
    text: '¿Qué relación tiene con esa niña o ese niño?',
    options: [
      o('madre', 'Madre'),
      o('padre', 'Padre'),
      o('abuelos', 'Abuela o abuelo'),
      other('Otro familiar', 'otro_familiar'),
      other('Otra persona cuidadora', 'otro_cuidador'),
    ],
  },
  {
    id: 'F1r', section: 'ficha', kind: 'single', skip: 'No confirma una etapa', endsIf: (a) => !a.F1r?.selected,
    text: '¿En qué etapa desea centrarse hoy?',
    note: 'Si hay dos etapas, deje que la persona elija una. Si hay una sola, confírmela.',
    options: [
      o('A-G', 'Gestación', { when: isPregnant }),
      o('A-I', 'Nacimiento a 23 meses', { when: (a) => ageUnknown(a) || chose(a, 'F1i', '0_5m', '6_11m', '12_23m') }),
      o('B', 'De 2 a 6 años cumplidos', { when: (a) => ageUnknown(a) || chose(a, 'F1i', '2_3a', '4_6a') }),
    ],
  },

  // Page 3. Residence and language
  {
    id: 'F3a', section: 'ficha', kind: 'single', dropdown: true,
    text: '¿En qué provincia vive habitualmente?',
    options: [
      ...['Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi', 'El Oro', 'Esmeraldas', 'Galápagos', 'Guayas', 'Imbabura', 'Loja',
        'Los Ríos', 'Manabí', 'Morona Santiago', 'Napo', 'Orellana', 'Pastaza', 'Pichincha', 'Santa Elena', 'Santo Domingo de los Tsáchilas',
        'Sucumbíos', 'Tungurahua', 'Zamora Chinchipe'].map((name) => o(name, name)),
      unsure,
    ],
  },
  { id: 'F3a2', section: 'ficha', kind: 'text', unknown: true, text: '¿En qué cantón vive habitualmente?' },
  {
    id: 'F3b', section: 'ficha', kind: 'single',
    text: '¿En qué región vive?',
    options: [o('costa', 'Costa'), o('sierra', 'Sierra'), o('amazonia', 'Amazonía'), o('insular', 'Insular (Galápagos)'), unsure],
  },
  {
    id: 'F3c', section: 'ficha', kind: 'single',
    text: '¿En qué tipo de zona vive?',
    options: [o('urbana', 'Urbana'), o('rural', 'Rural'), unsure],
  },
  {
    id: 'F4', section: 'ficha', kind: 'multiple',
    text: '¿En qué idioma o lengua preferiría recibir información?',
    options: [o('espanol', 'Español'), o('kichwa', 'Kichwa'), o('shuar', 'Shuar'), other('Otro idioma o lengua'), unsure],
  },
  {
    id: 'F5', section: 'ficha', kind: 'single',
    text: 'Según su cultura y costumbres, ¿cómo se identifica?',
    note: 'Respuesta voluntaria.',
    options: [
      o('indigena', 'Indígena'),
      o('afroecuatoriana', 'Afroecuatoriana/o o afrodescendiente'),
      o('negra', 'Negra/o'),
      o('mulata', 'Mulata/o'),
      o('montubia', 'Montubia/o'),
      o('mestiza', 'Mestiza/o'),
      o('blanca', 'Blanca/o'),
      other('Otra identidad'),
      unsure,
    ],
  },
  {
    id: 'F6', section: 'ficha', kind: 'single',
    text: '¿Cuál es el nivel de estudios más alto que cursó?',
    note: 'Respuesta voluntaria.',
    options: [
      o('ninguno', 'Ninguno'),
      o('primaria', 'Primaria o educación básica'),
      o('secundaria', 'Secundaria o bachillerato'),
      o('superior', 'Superior'),
      other('Otro nivel'),
      unsure,
    ],
  },

  // Page 3. Experience before the invitation
  {
    id: 'I1', section: 'app', kind: 'single',
    text: 'Antes de esta invitación, ¿cuál era su experiencia con InfanciaEc?',
    note: 'No explique las funciones ni muestre la aplicación. Si la tiene instalada con cuenta y dejó de usarla, marque «pero no la uso». Si falló el registro y la usó como invitado, marque «no pude completar el registro».',
    options: [
      o('1', 'La tengo instalada, tengo cuenta y la uso.'),
      o('2', 'La tengo instalada y tengo cuenta, pero no la uso.'),
      o('3', 'La instalé, pero no pude completar el registro.'),
      o('4', 'La usé antes, pero dejé de hacerlo.'),
      o('5', 'La conocía, pero nunca la instalé ni la usé.'),
      o('6', 'No la conocía.'),
      o('7', 'La uso como invitado o en un teléfono prestado.'),
      other('Otra situación', '8'),
      unsure,
    ],
  },
  {
    id: 'I1a', section: 'app', kind: 'single', when: (a) => chose(a, 'I1', '2', '3', '8'),
    text: 'Además de instalarla o registrarse, ¿llegó a usar alguna función?',
    options: [yes, no, forgot],
  },

  // Page 4
  {
    id: 'I2', section: 'app', kind: 'multiple', when: knewApp,
    text: '¿Cómo se enteró de que existía InfanciaEc?',
    options: [
      o('mtdh', 'Equipo territorial del Ministerio de Trabajo y Desarrollo Humano (MTDH)'),
      o('educadora', 'Educadora o promotor'),
      o('centro_salud', 'Centro de salud'),
      o('familiares', 'Familiares o amistades'),
      o('redes', 'Redes sociales'),
      o('tienda', 'Tienda de aplicaciones'),
      o('charlas', 'Charlas, ferias, talleres o visitas domiciliarias'),
      o('cdi', 'Centros de Desarrollo Infantil (CDI)'),
      o('cnh', 'Servicios Creciendo con Nuestros Hijos (CNH)'),
      o('graficos', 'Materiales gráficos o códigos QR'),
      o('radio_tv', 'Radio o televisión'),
      other('Otro medio'),
      forgot,
    ],
  },
  {
    // With a single answer in I2, that one is the first.
    id: 'I2a', section: 'app', kind: 'single', when: (a) => (a.I2?.selected?.length ?? 0) > 1, optionsFrom: 'I2',
    text: '¿Cuál fue el primer medio?',
    options: [forgot],
  },
  {
    id: 'I3', section: 'app', kind: 'single', when: usedApp,
    text: 'En los últimos 30 días, ¿cuántos días usó InfanciaEc?',
    options: [
      o('ninguno', 'Ningún día'),
      o('1', '1 día'),
      o('2_3', 'De 2 a 3 días'),
      o('4_7', 'De 4 a 7 días'),
      o('8_15', 'De 8 a 15 días'),
      o('16_30', 'De 16 a 30 días'),
      forgot,
    ],
  },
  {
    id: 'I3a', section: 'app', kind: 'single', when: stoppedUsing,
    text: 'Cuando la usaba, ¿con qué frecuencia la consultaba?',
    options: [
      o('varias_semana', 'Varias veces por semana'),
      o('una_semana', 'Una vez por semana'),
      o('dos_tres_mes', 'Dos o tres veces al mes'),
      o('una_mes', 'Una vez al mes o menos'),
      o('una_o_dos', 'Solo la abrí una o dos veces en total'),
      forgot,
    ],
  },
  {
    id: 'I3b', section: 'app', kind: 'multiple', when: usedApp,
    text: '¿En qué momentos suele o solía consultar InfanciaEc?',
    options: [
      o('control', 'Antes o después de un control de salud'),
      o('dudas_embarazo', 'Cuando tengo dudas sobre el embarazo'),
      o('alimentacion', 'Cuando necesito información de alimentación o nutrición'),
      o('desarrollo', 'Para saber cómo va el desarrollo de mi hija o hijo'),
      o('aviso', 'Al recibir un aviso o recordatorio'),
      o('servicio', 'Cuando necesito localizar un servicio de atención'),
      other('Otro momento'),
      forgot,
    ],
  },
  {
    id: 'I4', section: 'app', kind: 'multiple', when: usedApp,
    text: '¿Para qué usa o usaba la aplicación?',
    options: [
      o('embarazo', 'Consultar recomendaciones para el embarazo'),
      o('consejos', 'Ver consejos de cuidado'),
      o('recetas', 'Consultar recetas nutritivas'),
      o('lactancia', 'Resolver dudas sobre lactancia'),
      o('proximo_control', 'Revisar el próximo control o vacuna'),
      o('registrar_control', 'Registrar un control de peso y talla'),
      o('buscar_centro', 'Buscar un centro de atención'),
      o('desarrollo', 'Seguir el desarrollo por edad'),
      o('mensajes', 'Revisar mensajes'),
      other('Otra tarea'),
      forgot,
    ],
  },
  {
    id: 'I4a', section: 'app', kind: 'text', when: usedApp, skip: 'Sin ejemplo',
    text: 'Situación de uso',
    note: 'No lo pregunte. Si la persona contó un ejemplo al responder las dos preguntas anteriores, anótelo sin detalles personales.',
  },

  // Page 5
  {
    id: 'I5', section: 'app', kind: 'multiple', when: usedApp,
    text: '¿Qué le ha resultado difícil o confuso al usarla?',
    note: 'Escuche primero y marque lo que corresponda.',
    options: [
      o('entrar', 'Crear una cuenta o entrar'),
      o('encontrar', 'Encontrar lo que busco'),
      o('mi_etapa', 'Ubicar información para mi etapa de embarazo o la edad de la niña o el niño'),
      o('palabras', 'Entender palabras'),
      o('graficos', 'Interpretar gráficos, colores, símbolos o alertas'),
      o('letras', 'Leer letras pequeñas'),
      o('botones', 'Tocar botones'),
      o('registrar', 'Registrar un control'),
      o('aviso_control', 'Entender el aviso del próximo control'),
      o('idioma', 'Usarla en mi idioma'),
      o('costumbres', 'Relacionar los consejos con mis costumbres'),
      o('sin_ayuda', 'Usarla sin ayuda'),
      o('lenta', 'La aplicación se cierra o tarda'),
      o('conexion', 'Falta de conexión'),
      o('datos_espacio', 'Consume muchos datos o espacio'),
      other('Otra dificultad'),
      alone('nada', 'Nada'),
      unsure,
    ],
  },
  {
    id: 'I6', section: 'app', kind: 'single', when: usedApp,
    text: 'En general, ¿qué tan fácil o difícil le ha resultado usar InfanciaEc?',
    options: EASE,
  },
  {
    id: 'I7', section: 'app', kind: 'single', when: usedApp,
    text: '¿Buscó algo que no pudo encontrar?',
    options: [o('si', 'Sí', { specify: '¿Qué buscaba?' }), no, forgot],
  },
  {
    id: 'T1', section: 'app', kind: 'single', when: usedApp,
    text: '¿Qué quería hacer en ese momento?',
    readAloud: 'Piense en la última vez que abrió InfanciaEc.',
    note: 'Marque la tarea principal. Una sola, aunque antes haya señalado varias.',
    options: [
      o('D1', 'Entrar o recuperar la cuenta'),
      o('D2', 'Consultar Biblioteca'),
      o('D3', 'Buscar recetas'),
      o('D4', 'Consultar Lactancia'),
      o('D5', 'Ver o registrar un control'),
      o('D6', 'Buscar un centro de salud'),
      o('D7', 'Revisar un aviso'),
      o('D8', 'Usar Perfil o buscar ayuda'),
      o('D9', 'Consultar información sobre el embarazo'),
      other('Otra tarea'),
      forgot,
    ],
  },
  {
    id: 'T2', section: 'app', kind: 'single', when: namedTask,
    text: '¿Pudo completar esa tarea?',
    options: [
      o('sin_ayuda', 'Sí, sin ayuda'),
      o('con_ayuda', 'Sí, con ayuda de otra persona'),
      o('no_pudo', 'Lo intenté y no pude'),
      o('paro', 'Decidí parar'),
      forgot,
    ],
  },
  {
    id: 'T3', section: 'app', kind: 'single', when: namedTask,
    text: '¿Qué tan fácil o difícil le resultó hacer esa tarea?',
    options: EASE,
  },
  {
    id: 'T4', section: 'app', kind: 'single', when: namedTask,
    text: '¿En qué paso tuvo dificultad, si la hubo?',
    options: [o('sin_dificultad', 'Sin dificultad'), o('dificultad', 'Tuve dificultad', { specify: '¿En qué paso y qué ocurrió?' }), forgot],
  },
  {
    id: 'D0', section: 'app', kind: 'single', when: usedApp,
    text: '¿Cómo entró la última vez?',
    options: [o('cuenta', 'Con cuenta'), o('invitado', 'Como invitado'), o('no_entro', 'No logré entrar'), forgot],
  },

  // Page 6. Only the question of the task chosen in T1
  {
    id: 'D1', section: 'app', kind: 'single', when: did('D1'),
    text: '¿Qué podía hacer sin crear una cuenta, según lo que vio?',
    note: 'No lea las opciones.',
    options: [
      o('consultar', 'Consultar información'),
      o('guardar', 'Guardar controles'),
      o('ambas', 'Ambas cosas'),
      o('no_vio', 'No vi esa opción'),
      o('no_claro', 'No me quedó claro'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D2', section: 'app', kind: 'single', when: did('D2'),
    text: '¿Cómo supo para qué edad o etapa era el consejo de la Biblioteca?',
    note: 'No lea las opciones.',
    options: [
      o('titulo', 'Por el título'),
      o('categoria', 'Por la categoría'),
      o('texto', 'Por el texto'),
      other('Otra señal'),
      o('no_supo', 'No pude saberlo'),
      o('no_abrio', 'No abrí el consejo'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D3', section: 'app', kind: 'single', when: did('D3'),
    text: '¿Qué filtro usó para buscar una receta?',
    note: 'No lea las opciones.',
    options: [
      o('region', 'Región'),
      o('etapa', 'Etapa o edad'),
      o('ambos', 'Ambos'),
      other('Otro filtro'),
      o('no_encontro', 'No encontré filtros'),
      o('no_necesito', 'No los necesité'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D4', section: 'app', kind: 'single', when: did('D4'),
    text: '¿Cómo reconoció la guía de Lactancia que necesitaba?',
    note: 'No lea las opciones.',
    options: [
      o('titulo', 'Por el título'),
      o('varias', 'Abrí varias guías'),
      o('no_entendio', 'No entendí los títulos'),
      o('faltaba', 'Faltaba el tema'),
      other('Otra situación'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D5', section: 'app', kind: 'single', when: did('D5'),
    text: '¿Cómo supo si el control se guardó?',
    note: 'No lea las opciones.',
    options: [
      o('confirmacion', 'Vi una confirmación'),
      o('grafico', 'Revisé el gráfico'),
      o('ficha', 'Volví a la ficha'),
      o('error', 'Vi un error'),
      o('no_supo', 'No lo supe'),
      o('solo_consulto', 'Solo consulté'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D6', section: 'app', kind: 'single', when: did('D6'),
    text: '¿Cómo localizó el centro de salud?',
    note: 'No lea las opciones.',
    options: [
      o('mapa', 'Mapa'),
      o('lista', 'Lista'),
      o('busqueda', 'Búsqueda por nombre o lugar'),
      other('Otro medio'),
      o('no_encontro', 'No lo encontré'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D7', section: 'app', kind: 'single', when: did('D7'),
    text: '¿Qué se abrió al tocar el aviso?',
    note: 'No lea las opciones.',
    options: [
      o('detalle', 'El detalle esperado'),
      o('inicio', 'El inicio'),
      other('Otra pantalla'),
      o('nada', 'Nada'),
      o('historial', 'Solo revisé el historial de mensajes'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D8', section: 'app', kind: 'single', when: did('D8'),
    text: 'En Perfil, ¿encontró lo que buscaba?',
    note: 'No lea las opciones.',
    options: [
      o('directo', 'Sí, directamente'),
      o('intentos', 'Sí, tras varios intentos'),
      o('no_supo', 'No supe dónde buscar'),
      o('no_estaba', 'No estaba'),
      other('Otra situación'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'D9', section: 'app', kind: 'single', when: did('D9'),
    text: '¿Cómo reconoció que la información era para su etapa de embarazo?',
    note: 'No lea las opciones.',
    options: [
      o('trimestre', 'Por el trimestre'),
      o('mes_semana', 'Por el mes o la semana'),
      o('texto', 'Por el texto'),
      other('Otra señal'),
      o('no_reconocio', 'No pude reconocerlo'),
      ...NOT_KNOWN,
    ],
  },
  {
    id: 'C0', section: 'app', kind: 'single', when: usedApp,
    text: '¿Recuerda haber consultado un consejo, una guía o una receta en InfanciaEc?',
    note: 'Si no coincide con los días de uso que indicó antes, aclárelo con la persona.',
    options: [
      o('reciente', 'Sí, en los últimos 30 días'),
      o('antes', 'Sí, hace más de 30 días'),
      o('ninguno', 'No he consultado ninguno'),
      forgot,
    ],
  },
  {
    id: 'C1', section: 'app', kind: 'single', when: readContent,
    text: '¿Qué tan confiable le pareció?',
    note: 'Sobre el último contenido que consultó.',
    options: [
      o('1', '1 Nada confiable'),
      o('2', '2 Poco confiable'),
      o('3', '3 Medianamente confiable'),
      o('4', '4 Bastante confiable'),
      o('5', '5 Muy confiable'),
      cannotRate,
    ],
  },
  { id: 'C2', section: 'app', kind: 'text', when: all(readContent, (a) => Boolean(a.C1?.selected)), text: '¿Qué le hizo pensar eso?' },
  {
    id: 'C3', section: 'app', kind: 'single', when: readContent,
    text: '¿Cuánto entendió de lo que explicaba?',
    options: [o('todo', 'Todo'), o('casi_todo', 'Casi todo'), o('parte', 'Una parte'), o('nada', 'Nada'), forgot],
  },

  // Page 7
  {
    id: 'C4', section: 'app', kind: 'single', when: readContent,
    text: '¿Qué hizo con la información?',
    note: 'Marque la acción principal.',
    options: [
      o('practica', 'La puse en práctica'),
      o('orientacion', 'Pedí orientación'),
      o('compartio', 'La compartí sin aplicarla'),
      o('no_uso', 'No la usé'),
      o('sin_ocasion', 'No tuve ocasión'),
      other('Otra acción'),
      forgot,
    ],
  },
  {
    id: 'C5', section: 'app', kind: 'single', when: readContent,
    text: '¿Qué otra forma de explicarlo le habría ayudado más?',
    options: [
      o('texto', 'Texto corto'),
      o('audio', 'Audio'),
      o('dibujos', 'Pasos con dibujos'),
      o('video', 'Video corto con subtítulos'),
      o('ejemplo', 'Ejemplo familiar'),
      o('personal', 'Explicación personal'),
      other('Otra forma'),
      o('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  {
    id: 'C6', section: 'app', kind: 'multiple', when: readContent, max: 2,
    text: '¿Qué le gustaría comprobar antes de usar ese consejo?',
    options: [
      o('quien_preparo', 'Quién lo preparó'),
      o('quien_reviso', 'Quién lo revisó'),
      o('cuando', 'Cuándo se revisó'),
      o('edad', 'Para qué edad o etapa sirve'),
      o('dudas', 'Dónde consultar dudas'),
      other('Otra cosa'),
      alone('nada', 'Nada más'),
      unsure,
    ],
  },
  {
    id: 'I8', section: 'app', kind: 'multiple', when: stoppedUsing,
    text: '¿Por qué dejó de usar InfanciaEc o no la usó en los últimos 30 días?',
    options: [
      o('no_necesito', 'No la necesité'),
      o('no_util', 'No encontraba información útil'),
      o('dificil', 'Era difícil de usar'),
      o('espacio', 'Ocupaba mucho espacio'),
      o('internet', 'Necesitaba internet'),
      o('contrasena', 'No pude entrar u olvidé mi contraseña'),
      o('fallo', 'Falló la aplicación'),
      o('telefono', 'Cambié o perdí el teléfono'),
      o('crecio', 'La niña o el niño creció'),
      o('fin_embarazo', 'Terminó el embarazo'),
      o('privacidad', 'Me preocupó la privacidad'),
      other('Otra razón'),
      unsure,
    ],
  },
  {
    id: 'I9', section: 'app', kind: 'multiple', when: neverStarted,
    text: '¿Qué le impidió instalarla, registrarse o empezar a usarla?',
    note: 'Adapte la pregunta al paso al que llegó la persona.',
    options: [
      o('no_sabia', 'No sabía para qué servía'),
      o('no_necesaria', 'No la consideraba necesaria'),
      o('costo', 'Pensaba que tenía costo'),
      o('sin_telefono', 'No tenía teléfono'),
      o('espacio', 'Sin espacio'),
      o('internet', 'Sin internet o datos'),
      o('instalar', 'No sabía instalarla'),
      o('registro', 'No completé el registro'),
      o('mis_datos', 'No quería dar mis datos'),
      o('desconfianza', 'Desconfiaba de la información'),
      o('ayuda', 'Necesitaba ayuda'),
      o('personal_salud', 'Prefiero al personal de salud'),
      o('otra_herramienta', 'Uso otra herramienta para el embarazo o el desarrollo infantil'),
      other('Otra razón'),
      alone('nada', 'Nada'),
      unsure,
    ],
  },
  {
    id: 'I9a', section: 'app', kind: 'text', skip: 'No lo intentó o no responde',
    when: (a) => neverStarted(a) && (chose(a, 'I1', '3') || chose(a, 'I9', 'instalar', 'registro')),
    text: '¿En qué paso se detuvo y qué ayuda habría necesitado?',
    note: 'Solo si intentó instalarla o registrarse sin éxito.',
  },
  {
    id: 'I9b', section: 'app', kind: 'text', when: (a) => chose(a, 'I9', 'otra_herramienta'),
    text: '¿Qué otra herramienta utiliza y para qué?',
  },
  {
    id: 'I10', section: 'app', kind: 'text', when: knewApp,
    text: '¿Qué información, contenidos o funciones le gustaría que se incorporen a InfanciaEc?',
    note: 'Distinga lo que propone de las funciones que recuerda haber usado.',
  },

  // Page 8. Common questions
  {
    id: 'U1', section: 'general', kind: 'single',
    text: '¿Qué tipo de teléfono utiliza con más frecuencia?',
    note: 'Incluya equipos prestados.',
    options: [
      o('android', 'Android'),
      o('iphone', 'iPhone'),
      other('Otro con aplicaciones'),
      o('basico', 'Básico sin aplicaciones'),
      o('no_usa', 'No uso teléfono'),
      unsure,
    ],
  },
  {
    id: 'U1a', section: 'general', kind: 'single', when: usesPhone,
    text: '¿De qué marca es el teléfono?',
    note: 'No deduzca el sistema por la marca.',
    options: [
      o('samsung', 'Samsung'),
      o('xiaomi', 'Xiaomi'),
      o('motorola', 'Motorola'),
      o('huawei', 'Huawei'),
      o('honor', 'Honor'),
      o('apple', 'Apple'),
      other('Otra marca'),
      unsure,
    ],
  },
  {
    id: 'U2', section: 'general', kind: 'multiple', when: usesPhone,
    text: '¿Cuáles de estas situaciones le ocurren con el teléfono?',
    options: [
      o('compartido', 'Lo comparto'),
      o('espacio', 'Falta de espacio'),
      o('sin_saldo', 'Me quedo sin saldo o datos'),
      o('senal', 'Señal mala o nula'),
      o('luz', 'Cortes de luz que impiden cargarlo'),
      other('Otra situación'),
      alone('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  {
    id: 'U3', section: 'general', kind: 'multiple',
    text: '¿Cómo se conecta normalmente a internet?',
    options: [
      o('recargas', 'Datos con recargas'),
      o('plan', 'Plan mensual'),
      o('wifi_casa', 'Wifi de casa'),
      o('wifi_otro', 'Wifi de otro lugar'),
      other('Otro medio'),
      alone('sin_conexion', 'Sin conexión'),
      unsure,
    ],
  },
  {
    id: 'U4', section: 'general', kind: 'multiple',
    text: '¿Qué aplicaciones usa con frecuencia?',
    options: [
      o('whatsapp', 'WhatsApp'),
      o('facebook', 'Facebook'),
      o('tiktok', 'TikTok'),
      o('youtube', 'YouTube'),
      o('instagram', 'Instagram'),
      o('banca', 'Banca'),
      o('salud', 'Salud'),
      o('embarazo', 'Seguimiento del embarazo'),
      o('nutricion', 'Nutrición'),
      o('desarrollo', 'Seguimiento del desarrollo infantil'),
      other('Otra aplicación'),
      alone('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  {
    id: 'U4a', section: 'general', kind: 'multiple',
    text: '¿Qué apoyo necesitaría para consultar un consejo en InfanciaEc?',
    options: [
      o('letra', 'Letra más grande'),
      o('voz', 'Lectura en voz alta'),
      o('contraste', 'Más contraste'),
      o('botones', 'Botones grandes'),
      o('paso_a_paso', 'Uso paso a paso'),
      other('Otro idioma', 'idioma'),
      o('ayuda', 'Ayuda personal'),
      other('Otro apoyo'),
      alone('ninguno', 'Ninguno'),
      unsure,
    ],
  },
  {
    id: 'U5', section: 'general', kind: 'multiple',
    text: '¿Cómo prefiere recibir consejos para esta etapa?',
    options: [
      o('textos', 'Textos cortos'),
      o('audios', 'Audios'),
      o('videos', 'Videos cortos con subtítulos'),
      o('imagenes', 'Imágenes o ilustraciones'),
      o('pasos', 'Pasos con imágenes'),
      o('conversacion', 'Conversación con alguien'),
      other('Otra forma'),
      alone('sin_preferencia', 'Sin preferencia'),
      unsure,
    ],
  },
  {
    id: 'U6', section: 'general', kind: 'single',
    text: 'Si tiene dudas de salud o alimentación en el embarazo o la crianza, ¿a quién acude primero?',
    options: [
      o('salud', 'Personal o centro de salud'),
      o('mtdh', 'Equipo territorial del MTDH'),
      o('educadora', 'Educadora o promotor'),
      o('familiares', 'Familiares'),
      o('partera', 'Partera o persona con saberes tradicionales'),
      o('internet', 'Internet o redes sociales'),
      o('farmacia', 'Farmacia'),
      other('Otra fuente'),
      o('nadie', 'A nadie'),
      unsure,
    ],
  },
  {
    id: 'U7', section: 'general', kind: 'multiple',
    text: '¿Dónde guarda los datos de controles prenatales o infantiles, vacunas, peso y talla?',
    note: 'No pida ver el carné, el teléfono, medidas, contraseñas ni capturas.',
    options: [
      o('carne', 'Carné de salud en papel'),
      o('fotos', 'Fotos en el teléfono'),
      o('cuaderno', 'Cuaderno'),
      o('infanciaec', 'InfanciaEc'),
      other('Otra aplicación', 'otra_app'),
      other('Otro lugar'),
      alone('no_guarda', 'No la guardo'),
      alone('no_corresponde', 'No corresponde'),
      unsure,
    ],
  },
  {
    id: 'U8', section: 'general', kind: 'single',
    text: '¿Qué recordatorio le serviría más para las citas o controles?',
    options: [
      o('notificacion', 'Notificación en el teléfono'),
      o('sms', 'Mensaje de texto (SMS)'),
      o('whatsapp', 'WhatsApp'),
      o('llamada', 'Llamada'),
      o('centro_salud', 'Centro de salud'),
      o('educadora', 'Educadora'),
      o('mtdh', 'Equipo territorial del MTDH'),
      other('Otro medio'),
      o('ninguno', 'Ninguno'),
      unsure,
    ],
  },

  // Page 9
  {
    id: 'U9', section: 'temas', kind: 'text',
    text: '¿Le preocupa algo de guardar datos del embarazo o de la niña o el niño en una aplicación? ¿Qué le preocupa?',
    note: 'No ofrezca ejemplos.',
  },
  {
    id: 'U10', section: 'temas', kind: 'text',
    text: 'Si una aplicación pudiera ayudarle con una sola cosa en el embarazo o el cuidado diario de la niña o el niño, ¿cuál sería?',
    note: 'No ofrezca ejemplos. Anote una necesidad concreta.',
  },
  {
    id: 'N1', section: 'temas', kind: 'multiple', max: 3, alternate: true,
    text: '¿Sobre qué temas le gustaría encontrar orientación?',
    readAloud: '¿Qué le gustaría encontrar en InfanciaEc para esta etapa? Puede proponer algo nuevo.',
    options: [
      o('embarazo', 'Embarazo por trimestre'),
      o('nacimiento', 'Preparación para el nacimiento'),
      o('alimentacion', 'Alimentación familiar'),
      o('nutricion_gestacion', 'Nutrición durante la gestación'),
      o('lactancia', 'Lactancia materna'),
      o('complementaria', 'Alimentación complementaria'),
      o('recetas', 'Recetas nutritivas'),
      o('higiene', 'Higiene'),
      o('agua', 'Agua segura'),
      o('controles', 'Controles de salud'),
      o('vacunas', 'Vacunas'),
      o('alerta', 'Señales de alerta'),
      o('crecimiento', 'Crecimiento y estado nutricional'),
      o('juego', 'Estimulación y juego'),
      o('lenguaje', 'Lenguaje y desarrollo infantil'),
      o('crianza', 'Crianza y convivencia'),
      other('Otro tema'),
      alone('ninguno', 'Ninguno por ahora'),
      unsure,
    ],
  },
  {
    id: 'N2', section: 'temas', kind: 'single', when: hasTopic, optionsFrom: 'N1',
    text: '¿Cuál de los temas que eligió necesita consultar primero?',
    note: 'Si eligió uno solo, confírmelo.',
    options: [o('sin_preferencia', 'Sin preferencia')],
  },
  { id: 'N3', section: 'temas', kind: 'text', when: hasPriority, text: '¿Qué pregunta sobre ese tema quisiera resolver con InfanciaEc?' },
  {
    id: 'N4', section: 'temas', kind: 'single',
    text: 'Si no tuviera internet, ¿qué preferiría poder consultar?',
    options: [
      o('consejos', 'Consejos'),
      o('recetas', 'Recetas'),
      o('centros', 'Lista de centros'),
      o('recordatorios', 'Recordatorios'),
      o('controles', 'Controles guardados'),
      other('Otra información'),
      o('nada', 'Nada'),
      unsure,
    ],
  },
  {
    id: 'N5', section: 'temas', kind: 'multiple',
    text: 'Antes de guardar una ficha en InfanciaEc, ¿qué necesitaría saber?',
    options: [
      o('que_datos', 'Qué datos se piden'),
      o('quien', 'Quién podrá verlos'),
      o('corregir', 'Cómo corregirlos'),
      o('borrar', 'Cómo borrarlos'),
      o('proteger', 'Cómo protegerlos en un teléfono compartido'),
      other('Otra duda'),
      alone('nada', 'Nada más'),
      unsure,
    ],
  },

  // Page 10. Route A-G
  {
    id: 'G1', section: 'grupo', kind: 'text', when: inAG,
    text: 'En esta etapa del embarazo, ¿qué le gustaría saber antes de su próximo control?',
    note: 'No pida diagnósticos, resultados, fechas de parto ni detalles de su historia clínica.',
  },
  {
    id: 'G2', section: 'grupo', kind: 'multiple', when: inAG,
    text: '¿Qué dificultades tiene para acudir a los controles del embarazo?',
    options: [
      o('costo', 'Costo del traslado'),
      o('distancia', 'Distancia o transporte'),
      o('horarios', 'Horarios'),
      o('cita', 'Conseguir una cita'),
      o('trabajo', 'Trabajo o tareas de cuidado'),
      o('compania', 'Falta de compañía'),
      o('trato', 'Idioma o trato recibido'),
      other('Otra dificultad'),
      alone('ninguna', 'Ninguna'),
      alone('no_corresponde', 'Aún no corresponde'),
      unsure,
    ],
  },
  {
    id: 'G3', section: 'grupo', kind: 'multiple', when: inAG,
    text: '¿Qué se le hace difícil al elegir o preparar alimentos durante el embarazo?',
    options: [
      o('costo', 'Costo'),
      o('conseguir', 'Conseguir alimentos nutritivos cerca de casa'),
      o('porcion', 'Saber qué porción preparar'),
      o('tiempo', 'Tiempo para cocinar'),
      o('costumbres', 'Preferencias o costumbres familiares'),
      o('cultura', 'Consejos que no se ajustan a mi cultura'),
      other('Otra dificultad'),
      alone('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  {
    id: 'G4', section: 'grupo', kind: 'single', when: inAG,
    text: '¿Hay alguna recomendación del embarazo que le resulte difícil seguir?',
    options: [o('si', 'Sí', { specify: '¿Qué lo hace difícil?' }), no, o('sin_consejos', 'No he recibido consejos')],
  },
  {
    id: 'G5', section: 'grupo', kind: 'single', when: inAG,
    text: '¿Cómo querría identificar la información que corresponde a su embarazo?',
    options: [
      o('trimestre', 'Por trimestre'),
      o('semana', 'Por semana'),
      o('mes', 'Por mes'),
      o('tema', 'Por tema'),
      o('ilustracion', 'Por una ilustración'),
      other('Otra forma'),
      o('sin_preferencia', 'Sin preferencia'),
      unsure,
    ],
  },
  {
    id: 'G6', section: 'grupo', kind: 'single', when: inAG,
    text: 'Si recibiera un aviso sobre un control, ¿qué dato quisiera ver primero?',
    options: [
      o('fecha', 'Fecha y hora'),
      o('lugar', 'Lugar'),
      o('motivo', 'Motivo'),
      o('confirmar', 'Cómo confirmar o cambiar la cita'),
      o('dudas', 'Dónde consultar dudas'),
      other('Otro dato'),
      o('sin_avisos', 'No deseo avisos'),
      unsure,
    ],
  },
  {
    id: 'G7', section: 'grupo', kind: 'multiple', when: inAG,
    text: '¿Quiénes le apoyan en la alimentación, los controles o los preparativos para el nacimiento?',
    note: 'Indique su relación, sin nombres.',
    options: [
      o('pareja', 'Pareja'),
      o('padres', 'Madre o padre'),
      other('Otros familiares', 'otros_familiares'),
      o('amistades', 'Amistades o vecinos'),
      o('salud', 'Personal de salud'),
      o('mtdh', 'Equipo territorial del MTDH'),
      other('Otra persona'),
      alone('nadie', 'Nadie'),
      unsure,
    ],
  },
  {
    id: 'G8', section: 'grupo', kind: 'text', when: inAG,
    text: '¿Qué necesitaría encontrar en InfanciaEc para pasar de los consejos del embarazo a los del recién nacido?',
  },

  // Page 11. Route A-I
  {
    id: 'A1', section: 'grupo', kind: 'text', when: inAI,
    text: '¿Qué señales de alerta reconoce cuando algo no anda bien con la niña o el niño?',
    note: 'Anote las señales que mencione. No sugiera síntomas.',
  },
  { id: 'A1b', section: 'grupo', kind: 'text', when: inAI, text: '¿Qué haría al notarlas?' },
  {
    id: 'A2', section: 'grupo', kind: 'multiple', when: inAI,
    text: '¿Qué dificultades ha tenido con la alimentación en esta etapa?',
    note: 'Considere lo que corresponda a su experiencia.',
    options: [
      o('leche', 'Tener suficiente leche'),
      o('agarre', 'Lograr que se agarre al pecho'),
      o('trabajo', 'Dar de lactar al volver al trabajo'),
      o('satisfecho', 'Saber si quedó satisfecho'),
      o('otros_alimentos', 'Empezar con otros alimentos'),
      o('porcion', 'Saber qué porción ofrecer'),
      o('costo', 'Costo de los alimentos'),
      o('disponibilidad', 'Poca disponibilidad de alimentos nutritivos'),
      o('costumbres', 'Costumbres familiares'),
      o('cultura', 'Consejos que no se ajustan a mi cultura'),
      other('Otra dificultad'),
      alone('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  {
    id: 'A3', section: 'grupo', kind: 'single', when: inAI,
    text: '¿Qué tan claro tiene qué cambios esperar a su edad, por ejemplo, al moverse o comunicarse?',
    options: [o('muy', 'Muy claro'), o('algo', 'Algo claro'), o('poco', 'Poco claro'), o('nada', 'Nada claro'), unsure],
  },
  {
    id: 'A4', section: 'grupo', kind: 'single', when: inAI,
    text: 'En los controles, ¿entiende qué significan el peso y la talla de la niña o el niño?',
    options: [
      o('siempre', 'Siempre'),
      o('a_veces', 'A veces'),
      o('nunca', 'Nunca'),
      o('no_explican', 'No me lo explican'),
      o('sin_control', 'Aún no ha tenido un control'),
      unsure,
    ],
  },
  {
    id: 'A5', section: 'grupo', kind: 'multiple', when: inAI,
    text: '¿Qué dificultades encuentra para acudir a sus controles de salud?',
    options: [
      o('costo', 'Costo'),
      o('distancia', 'Distancia o transporte'),
      o('horarios', 'Horarios'),
      o('citas', 'Falta de citas'),
      o('trabajo', 'Trabajo o tareas de cuidado'),
      o('trato', 'Idioma o trato'),
      other('Otra dificultad'),
      alone('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  { id: 'A6', section: 'grupo', kind: 'text', when: inAI, text: '¿Qué información necesita para entender mejor su crecimiento y estado nutricional?' },
  { id: 'A7', section: 'grupo', kind: 'text', when: inAI, text: '¿Qué recomendación de cuidado le cuesta más poner en práctica y por qué?' },
  {
    id: 'A8', section: 'grupo', kind: 'text', when: inAI,
    text: '¿Qué contenido o función de InfanciaEc facilitaría su cuidado diario?',
    note: 'Pida un ejemplo de uso.',
  },
  {
    id: 'A9a', section: 'grupo', kind: 'text', when: inAI,
    text: '¿Qué familiares participan en la alimentación?',
    note: 'Anote el parentesco, sin nombres.',
  },
  {
    id: 'A9b', section: 'grupo', kind: 'text', when: inAI,
    text: '¿Qué familiares participan en el cuidado diario?',
    note: 'Anote el parentesco, sin nombres.',
  },
  {
    id: 'A9c', section: 'grupo', kind: 'text', when: inAI,
    text: '¿Qué familiares participan en la estimulación y el juego?',
    note: 'Anote el parentesco, sin nombres.',
  },

  // Page 12. Route B
  {
    id: 'B1', section: 'grupo', kind: 'multiple', when: inB,
    text: '¿Qué dificultades encuentra en la alimentación de la niña o el niño?',
    options: [
      o('no_quiere', 'No quiere comer'),
      o('pocas_frutas', 'Come poca fruta o verdura'),
      o('golosinas', 'Pide golosinas o comida rápida'),
      o('fuera', 'Come fuera'),
      o('porcion', 'Calcular la porción'),
      o('tiempo', 'Falta de tiempo'),
      o('costo', 'Costo'),
      o('escasez', 'Escasez de alimentos nutritivos'),
      o('habitos', 'Hábitos familiares'),
      o('cultura', 'Recetas ajenas a nuestra cultura'),
      other('Otra dificultad'),
      alone('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  {
    id: 'B2', section: 'grupo', kind: 'multiple', when: inB,
    text: '¿Qué le preocupa del desarrollo de la niña o el niño?',
    options: [
      o('habla', 'Habla poco o no se le entiende'),
      o('aprendizaje', 'Aprendizaje'),
      o('conducta', 'Rabietas o conducta'),
      o('relacion', 'Relación con otras niñas y niños'),
      o('pantallas', 'Tiempo de pantalla'),
      o('escuela', 'Preparación escolar'),
      other('Otra preocupación'),
      alone('nada', 'Nada'),
      unsure,
    ],
  },
  {
    id: 'B3', section: 'grupo', kind: 'multiple', when: inB,
    text: '¿Quién cuida a la niña o el niño durante el día?',
    options: [
      o('yo', 'Yo'),
      o('pareja', 'Mi pareja'),
      o('abuelos', 'Abuelas o abuelos'),
      other('Otros familiares', 'otros_familiares'),
      o('centro_infantil', 'Centro infantil'),
      o('escuela', 'Escuela o educación inicial'),
      other('Otra persona cuidadora'),
      unsure,
    ],
  },
  {
    id: 'B4', section: 'grupo', kind: 'single', when: inB,
    text: 'Desde que cumplió 2 años, ¿con qué frecuencia asiste a controles de salud?',
    options: [
      o('seis_meses', 'Cada 6 meses o menos'),
      o('siete_once', 'Cada 7 a 11 meses'),
      o('anual', 'Una vez al año'),
      o('menor', 'Con menor frecuencia'),
      o('enfermedad', 'Solo por enfermedad'),
      o('no_ha_ido', 'Aún no ha ido'),
      o('pronto', 'Aún es pronto para saberlo'),
      unsure,
    ],
  },
  {
    id: 'B5', section: 'grupo', kind: 'multiple', when: inB,
    text: '¿Qué ideas le gustaría recibir para hacer actividades en casa?',
    options: [
      o('juegos', 'Juegos para aprender y estimular el desarrollo'),
      o('canciones', 'Canciones y cuentos'),
      o('aire_libre', 'Juegos al aire libre'),
      o('comer', 'Ideas para comer'),
      o('recetas', 'Recetas nutritivas'),
      o('sin_pantallas', 'Actividades sin pantallas'),
      other('Otra idea'),
      alone('ninguna', 'Ninguna'),
      unsure,
    ],
  },
  {
    id: 'B6', section: 'grupo', kind: 'single', when: all(inB, isTwo),
    text: 'A los 2 años, ¿qué le gustaría seguir consultando en InfanciaEc?',
    options: [
      o('anteriores', 'Controles anteriores'),
      o('proximos', 'Próximos controles'),
      o('recetas', 'Recetas'),
      o('juegos', 'Juegos'),
      o('lenguaje', 'Lenguaje'),
      o('crianza', 'Crianza'),
      other('Otra opción'),
      o('nada', 'Nada'),
      unsure,
    ],
  },
  {
    id: 'B7', section: 'grupo', kind: 'single', when: all(inB, isTwo),
    text: 'A los 2 años, ¿dónde buscaría juegos para estimular el lenguaje?',
    options: [
      o('inicio', 'Inicio'),
      o('biblioteca', 'Biblioteca'),
      o('ficha', 'Ficha infantil'),
      o('juegos', 'Juegos'),
      o('buscador', 'Buscador'),
      other('Otro lugar'),
      o('no_buscaria', 'No los buscaría'),
      unsure,
    ],
  },
  {
    id: 'B8', section: 'grupo', kind: 'single', when: all(inB, isThreeToSix),
    text: 'De 3 a 6 años, ¿qué dato le ayudaría a elegir una actividad?',
    options: [
      o('edad', 'Edad'),
      o('duracion', 'Duración'),
      o('materiales', 'Materiales'),
      o('objetivo', 'Objetivo'),
      o('pasos', 'Pasos ilustrados'),
      other('Otro dato'),
      o('ninguno', 'Ninguno'),
      unsure,
    ],
  },
  {
    id: 'B9', section: 'grupo', kind: 'single', when: all(inB, isThreeToSix),
    text: 'De 3 a 6 años, ¿cómo compartiría un consejo con otro cuidador?',
    options: [
      o('enlace', 'Enlace'),
      o('imagen', 'Imagen sin datos personales'),
      o('audio', 'Audio'),
      o('impreso', 'Resumen impreso'),
      other('Otra forma'),
      o('no_compartiria', 'No lo compartiría'),
      unsure,
    ],
  },

  {
    id: 'P4', section: 'grupo', kind: 'single', skip: 'Sin respuesta',
    text: '¿Desea participar en la conversación grupal?',
    note: 'Pregúntelo en privado.',
    readAloud: 'Gracias por responder. Le invitamos a conversar con otras familias durante 40 minutos. Tomaremos notas sin nombres. Pediremos discreción, aunque no podemos garantizar lo que otros cuenten después. Puede retirarse sin afectar sus servicios.',
    options: [yes, no],
  },
]

/** For the routing questions, the answers that open the most questions. Used to count what may still come. */
export const longestRoute = (answers: Answers): Answers => ({
  P3a: { selected: ['si'] },
  P3b: { selected: ['si'] },
  F1i: { selected: ['2_3a'] },
  I1: { selected: ['3'] },
  I1a: { selected: ['si'] },
  I2: { selected: ['redes', 'tienda'] },
  I3: { selected: ['ninguno'] },
  T1: { selected: ['D1'] },
  C0: { selected: ['reciente'] },
  C1: { selected: ['1'] },
  I9: { selected: ['registro', 'otra_herramienta'] },
  U1: { selected: ['android'] },
  N1: { selected: ['agua'] },
  N2: { selected: answers.N1?.selected?.slice(0, 1) ?? ['agua'] },
})

export const groupOf = (answers: Answers) => answers.F1r?.selected?.[0] as Group | undefined
