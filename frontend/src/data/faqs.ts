// Preguntas frecuentes de PARKIA: una sola fuente para el Centro de ayuda,
// la página de Preguntas frecuentes y el chatbot ParkIA.
// Las respuestas usan HTML simple (<b>, <br>, listas) y siguen las reglas reales de la app
// (backend/apps/green_points/services.py y docs/green-points-tecnico.md).

export type FaqCategoryId = 'reservas' | 'pagos' | 'green-points' | 'cuenta' | 'soporte';

export interface FaqCategory {
  id: FaqCategoryId;
  label: string;
  short: string;
  desc: string;
}

export interface Faq {
  id: string;
  cat: FaqCategoryId;
  q: string;
  a: string;
  keywords?: string;
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  { id: 'reservas', label: 'Reservas', short: 'Reservas', desc: 'Cómo buscar y reservar, ingreso con QR, horarios y cancelaciones.' },
  { id: 'pagos', label: 'Pagos', short: 'Pagos', desc: 'Medios de pago, cobros, comprobantes y reembolsos.' },
  { id: 'green-points', label: 'Green Points y Park for Good', short: 'Green Points', desc: 'Cómo sumar puntos, tu 10% OFF y las causas que apoyamos.' },
  { id: 'cuenta', label: 'Cuenta', short: 'Cuenta', desc: 'Registro, contraseña, tus datos y cómo sumar tu estacionamiento.' },
  { id: 'soporte', label: 'Soporte', short: 'Soporte', desc: 'Reclamos, el asistente ParkIA y cómo hablar con el equipo.' },
];

export const FAQS: Faq[] = [
  // ---------------- Reservas: primeros pasos ----------------
  {
    id: 'que-es-parkia',
    cat: 'reservas',
    q: '¿Qué es PARKIA?',
    a: 'PARKIA es una plataforma para <b>buscar, comparar y reservar estacionamiento en CABA antes de salir</b>. Ves precios, distancia y lugares libres en tiempo real, reservás en minutos y entrás al garage con un código QR. Es un proyecto educativo desarrollado en el marco de Fundación Pescar.',
    keywords: 'plataforma app web que hace',
  },
  {
    id: 'necesito-cuenta',
    cat: 'cuenta',
    q: '¿Necesito una cuenta para usar PARKIA?',
    a: 'Podés buscar y comparar estacionamientos sin cuenta. Para <b>reservar</b>, guardar favoritos, sumar <b>Green Points</b> o dejar reseñas tenés que registrarte (es gratis) o ingresar con Google.',
    keywords: 'registrarme registro crear cuenta google login',
  },
  {
    id: 'como-reservar',
    cat: 'reservas',
    q: '¿Cómo busco y reservo un lugar?',
    a: '<ol><li><b>Buscá:</b> escribí a dónde vas o usá tu ubicación.</li><li><b>Compará:</b> mirá tarifas, distancia y disponibilidad en tiempo real en la lista o en el mapa.</li><li><b>Reservá:</b> elegí día, horario y plaza, confirmá el pago y recibí tu código de acceso en <b>Mis reservas</b>.</li></ol>',
    keywords: 'buscar reservar lugar cochera garage plaza',
  },
  {
    id: 'matching-ia',
    cat: 'reservas',
    q: '¿Qué es el matching con IA?',
    a: 'Es una forma guiada de encontrar tu lugar ideal. Respondés unas preguntas rápidas (precio máximo por hora, distancia a tu destino, techado, seguridad 24 hs, cargador eléctrico, accesibilidad y si tiene que estar abierto las 24 horas) y te mostramos <b>solo los estacionamientos que cumplen</b>, ordenados como <b>Recomendados</b>. Lo encontrás en <b>Buscar → "Encontrá tu lugar ideal"</b> o en el chat con ParkIA.',
    keywords: 'inteligencia artificial recomendacion recomendados filtros asistente',
  },

  // ---------------- Reservas ----------------
  {
    id: 'ingreso-qr',
    cat: 'reservas',
    q: '¿Cómo ingreso con el código QR?',
    a: '<ol><li>Abrí <b>Mis reservas</b> y entrá al detalle de tu reserva.</li><li>Mostrá el <b>código QR</b> al personal del garage cuando llegues.</li><li>Lo escanean, validan tu reserva y registran tu <b>entrada</b>; al salir se registra la <b>salida</b>.</li></ol>Si el QR no se valida, mostrá el código de tu reserva (por ejemplo PK-AB12CD) o llamá al garage: el teléfono está en el detalle.',
    keywords: 'qr codigo entrada ingreso garita check-in',
  },
  {
    id: 'llego-antes-despues',
    cat: 'reservas',
    q: '¿Qué pasa si llego antes o después de mi horario?',
    a: 'Tu reserva tiene un horario de <b>inicio y fin</b>. Si llegás antes, el lugar puede no estar libre todavía: conviene esperar al horario reservado o consultar con el garage. Si te pasás del horario, el tiempo extra puede tener un cargo según la tarifa por hora del garage. Si vas a llegar tarde, llamá al garage o cancelá y creá una nueva reserva desde <b>Mis reservas</b>.',
    keywords: 'tarde temprano horario extra demora',
  },
  {
    id: 'cancelar',
    cat: 'reservas',
    q: '¿Cómo cancelo o modifico una reserva?',
    a: 'Entrá a <b>Mis reservas</b>, abrí la reserva y tocá <b>Cancelar</b>. La cancelación es <b>gratuita hasta 1 hora antes</b> del ingreso. Para cambiar el horario, cancelá y creá una nueva reserva (sujeta a disponibilidad). Si ya pagaste y corresponde, el pago pasa a estado <b>Reintegrado</b>.',
    keywords: 'cancelar modificar cambiar horario anular',
  },
  {
    id: 'servicios',
    cat: 'reservas',
    q: '¿Hay cocheras techadas, con carga eléctrica o abiertas las 24 horas?',
    a: 'Sí. En <b>Buscar</b> usá los filtros de <b>Servicios e instalaciones</b>: techado o cubierto, seguridad con CCTV 24 hs, cargador para autos eléctricos, accesibilidad reducida y abierto 24 horas. También podés usar el matching con IA para que te pregunte qué necesitás.',
    keywords: 'techada cubierta electrico ev carga 24 horas seguridad cctv',
  },
  {
    id: 'plaza-accesible',
    cat: 'reservas',
    q: '¿Puedo reservar una plaza accesible?',
    a: 'Sí. Las plazas para personas con discapacidad se reservan con el <b>CUD verificado</b> en tu cuenta, así quedan disponibles para quien realmente las necesita. Desde la landing podés tocar <b>Ver lugares accesibles</b> y en Buscar filtrar por <b>Accesibilidad reducida</b>.',
    keywords: 'discapacidad cud accesible movilidad reducida',
  },
  {
    id: 'dejar-resena',
    cat: 'reservas',
    q: '¿Cómo dejo una reseña de un estacionamiento?',
    a: 'Solo pueden opinar quienes <b>completaron una reserva</b> en ese estacionamiento, así las reseñas son reales. Entrá a <b>Ver detalle</b> del garage, bajá hasta <b>Reseñas</b>, elegí de 1 a 5 estrellas y contá qué te pareció. También podés hacerlo desde <b>Mis reservas → Dejar reseña</b>. Tu opinión actualiza la calificación de la tarjeta.',
    keywords: 'reseña opinion calificacion estrellas comentario',
  },

  // ---------------- Pagos ----------------
  {
    id: 'medios-pago',
    cat: 'pagos',
    q: '¿Qué medios de pago aceptan?',
    a: '<b>Billeteras virtuales</b> (Mercado Pago, MODO y Ualá), <b>débito y crédito</b> (Visa y Mastercard) y <b>efectivo</b> con un código en Rapipago o Pago Fácil. Elegís el medio de pago al confirmar la reserva.',
    keywords: 'tarjeta efectivo mercado pago modo uala visa mastercard rapipago',
  },
  {
    id: 'mercado-pago',
    cat: 'pagos',
    q: '¿Cómo pago con Mercado Pago?',
    a: '<ol><li>Elegí tu garage, día y horario, y cargá los datos de tu vehículo.</li><li>Seleccioná <b>Mercado Pago</b> como medio de pago.</li><li>Completá el pago en la pantalla segura de Mercado Pago y volvés a PARKIA.</li></ol>El estado del pago (<b>Pendiente</b>, <b>Pagado</b> o <b>Reintegrado</b>) lo ves en <b>Mis reservas</b>.',
    keywords: 'mercadopago billetera pagar',
  },
  {
    id: 'cobro-duplicado',
    cat: 'pagos',
    q: 'Me cobraron dos veces, ¿qué hago?',
    a: 'Si ves dos cargos por la misma reserva, uno suele ser una <b>retención temporal</b> del banco que se libera en <b>3 a 5 días hábiles</b>. Si pasado ese plazo sigue duplicado, presentá un reclamo desde el chat y lo reintegramos.',
    keywords: 'doble cobro duplicado dos veces',
  },
  {
    id: 'pago-rechazado',
    cat: 'pagos',
    q: 'Mi pago fue rechazado, ¿pierdo el lugar?',
    a: 'Un pago rechazado suele deberse a fondos insuficientes, límite de compra online o datos mal ingresados. Probá con otra tarjeta o billetera: tu lugar se mantiene reservado por <b>10 minutos</b>.',
    keywords: 'rechazado fallo error tarjeta',
  },
  {
    id: 'reembolso',
    cat: 'pagos',
    q: '¿Cómo pido un reembolso?',
    a: 'Cancelando hasta <b>1 hora antes</b>, el reembolso es total y se acredita en <b>5 a 10 días hábiles</b> según tu banco. Fuera de ese plazo se evalúa caso por caso desde un reclamo.',
    keywords: 'reembolso devolucion reintegro plata',
  },
  {
    id: 'comprobante',
    cat: 'pagos',
    q: '¿Dónde veo mi comprobante de pago?',
    a: 'El comprobante llega por email al confirmar el pago. También lo encontrás en <b>Mis reservas</b>, en el detalle de la reserva. Si no lo ves, revisá la carpeta de spam.',
    keywords: 'factura recibo comprobante email',
  },

  // ---------------- Green Points y Park for Good ----------------
  {
    id: 'que-son-green-points',
    cat: 'green-points',
    q: '¿Qué son los Green Points?',
    a: 'Son los puntos con los que PARKIA premia que <b>reserves antes de salir y llegues directo</b> a tu lugar, sin dar vueltas a la manzana. Cada reserva validada suma <b>10 Green Points</b> y, al juntar <b>100</b>, tenés un <b>10% de descuento</b> en tu próxima reserva.',
    keywords: 'puntos green points premio beneficio',
  },
  {
    id: 'como-consigo-puntos',
    cat: 'green-points',
    q: '¿Cómo consigo puntos?',
    a: '<ol><li>Reservá tu lugar en PARKIA.</li><li>Al llegar, mostrá tu <b>código QR</b> en la garita para validar el ingreso.</li><li>Cuando la reserva termina, sumás <b>+10 Green Points</b>.</li></ol>Cada reserva suma una sola vez. Las reservas canceladas o en las que no se registró el ingreso no suman puntos.',
    keywords: 'sumar ganar acumular puntos',
  },
  {
    id: 'cuanto-descuento',
    cat: 'green-points',
    q: '¿Cuánto descuento puedo obtener?',
    a: 'Con <b>100 Green Points</b> obtenés un <b>10% de descuento</b> en tu próxima reserva. Al usarlo se descuentan 100 puntos de tu saldo. El descuento lo paga PARKIA con su comisión: el estacionamiento cobra su parte completa.',
    keywords: 'descuento 10% off canje',
  },
  {
    id: 'que-es-park-for-good',
    cat: 'green-points',
    q: '¿Qué es Park for Good?',
    a: 'Es el programa de impacto de PARKIA. Premia que evites dar vueltas buscando lugar (con Green Points) y destina el <b>5% de la comisión de PARKIA</b> a dos causas, <b>2,5% para cada una</b>: <b>Ambiente</b> (plantación de árboles nativos de Argentina) e <b>Inclusión</b> (accesibilidad universal para personas con discapacidad). Al usuario no se le cobra de más y el estacionamiento conserva su 80%.',
    keywords: 'park for good causas donacion ong ambiente inclusion',
  },
  {
    id: 'como-se-valida',
    cat: 'green-points',
    q: '¿Cómo se valida una reserva?',
    a: 'Una reserva queda <b>validada</b> cuando el personal del garage escanea tu <b>código QR</b> al entrar (se registra el check-in) o cuando el operador la marca como finalizada en el panel. Sin ingreso registrado, la reserva no suma Green Points.',
    keywords: 'validar validacion check-in qr garita',
  },
  {
    id: 'cuando-se-acreditan',
    cat: 'green-points',
    q: '¿En qué momento se acreditan los puntos?',
    a: 'Cuando la reserva validada <b>termina</b>: en el momento en que el garage registra tu salida o, si no la registra, al llegar la hora de fin de tu reserva. Los ves enseguida en <b>Mis reservas</b> y en el contador verde de la barra superior.',
    keywords: 'acreditan cuando llegan aparecen',
  },
  {
    id: 'descuento-automatico',
    cat: 'green-points',
    q: '¿El descuento se aplica automáticamente?',
    a: 'Sí. Si tenés <b>100 puntos o más</b>, el 10% se aplica solo en tu siguiente reserva, sin códigos ni pasos extra. Lo ves en el resumen antes de confirmar. Si cancelás esa reserva, los 100 puntos vuelven a tu saldo.',
    keywords: 'automatico aplicar usar descuento cupon',
  },
  {
    id: 'calculo-co2',
    cat: 'green-points',
    q: '¿Cómo se calcula el CO₂ que ahorro?',
    a: 'Usamos un valor de referencia para CABA: buscar lugar lleva en promedio <b>20 minutos</b> (según iProfesional), que equivalen a unos <b>5 km</b> de vueltas, que gastan <b>0,5 L de nafta</b> y emiten <b>1 kg de CO₂</b>. Por cada reserva validada sumamos 5 km, 0,5 L de nafta y 1 kg de CO₂ evitados. Son estimaciones, no mediciones de tu vehículo.',
    keywords: 'co2 carbono emisiones km kilometros calculo',
  },
  {
    id: 'puntos-cancelacion',
    cat: 'green-points',
    q: '¿Qué pasa con mis puntos si cancelo una reserva?',
    a: 'Si cancelás una reserva que ya te había sumado puntos, esos puntos se descuentan (tu saldo nunca queda en negativo). Si cancelás una reserva en la que usaste el 10% de descuento, te devolvemos los 100 puntos.',
    keywords: 'cancelar puntos devolucion',
  },
  {
    id: 'compensa-huella',
    cat: 'green-points',
    q: '¿Park for Good compensa mi huella de carbono?',
    a: '<b>No.</b> Park for Good no compensa emisiones: premia que evites dar vueltas, que es donde se origina el CO₂ innecesario al buscar lugar. La donación a las causas es aparte y no se usa para compensar tus emisiones.',
    keywords: 'huella carbono compensar',
  },
  {
    id: 'donde-veo-puntos',
    cat: 'green-points',
    q: '¿Dónde veo mis puntos?',
    a: 'En <b>Mis reservas</b>, en el panel <b>Tus Green Points e impacto</b>: saldo, cuánto te falta para el descuento, CO₂ y km ahorrados, historial y lo donado a las causas. También en el contador verde de la barra superior, o preguntale a ParkIA: <i>"¿Cuántos puntos tengo?"</i>.',
    keywords: 'saldo ver mis puntos historial',
  },

  // ---------------- Cuenta y soporte (Cuenta / Soporte) ----------------
  {
    id: 'recuperar-contrasena',
    cat: 'cuenta',
    q: '¿Cómo recupero mi contraseña?',
    a: 'En <b>Ingresar</b> tocá <b>¿Olvidaste tu contraseña?</b>, escribí tu email y te enviamos un enlace para crear una nueva.',
    keywords: 'contraseña clave olvide recuperar',
  },
  {
    id: 'registrar-estacionamiento',
    cat: 'cuenta',
    q: '¿Cómo registro mi estacionamiento en PARKIA?',
    a: '<ol><li>Creá tu cuenta como <b>propietario</b> desde <b>Registrate</b>.</li><li>Escribinos a equipoparkia@gmail.com con los datos del garage: nombre, dirección, capacidad, tarifas y horarios.</li><li>El equipo da de alta tu estacionamiento y desde tu panel administrás plazas y reservas.</li></ol>',
    keywords: 'dueño propietario garage sumar estacionamiento',
  },
  {
    id: 'reclamo',
    cat: 'soporte',
    q: '¿Cómo presento un reclamo?',
    a: 'Abrí el chat con <b>ParkIA</b> y elegí <b>Presentar un reclamo</b>: te pide la categoría, la reserva y una descripción, y te da un código para hacer el seguimiento desde <b>Ver mi reclamo</b>. Necesitás haber iniciado sesión.',
    keywords: 'reclamo queja problema',
  },
  {
    id: 'estado-reclamo',
    cat: 'soporte',
    q: '¿Cómo veo el estado de mi reclamo?',
    a: 'En el chat con <b>ParkIA</b> elegí <b>Ver mi reclamo</b>: te muestra tus últimos reclamos con su código (por ejemplo <b>RC-2026-10482</b>) y en qué estado está: <b>Recibido</b>, <b>En revisión</b> o <b>Resuelto</b>. Necesitás haber iniciado sesión.',
    keywords: 'reclamo estado seguimiento codigo consultar',
  },
  {
    id: 'que-es-parkia-chat',
    cat: 'soporte',
    q: '¿Qué es ParkIA y qué puede hacer?',
    a: 'Es el asistente de PARKIA: el botón de chat abajo a la derecha. Te <b>recomienda un estacionamiento</b> según tu destino y horario, te guía para <b>encontrar tu lugar ideal</b>, responde dudas de reservas, pagos y Green Points (por ejemplo <i>"¿Cuántos puntos tengo?"</i>) y te deja <b>presentar y seguir reclamos</b>.',
    keywords: 'chat chatbot asistente ia inteligencia artificial bot ayuda',
  },
  {
    id: 'soporte-humano',
    cat: 'soporte',
    q: '¿Cómo hablo con una persona del equipo?',
    a: 'Atendemos de <b>lunes a viernes de 8 a 20 h</b> en equipoparkia@gmail.com o desde la página de <b>Contacto</b>. Fuera de horario tu consulta queda registrada y la respondemos al iniciar el día.',
    keywords: 'soporte humano persona contacto email telefono',
  },
  {
    id: 'datos-personales',
    cat: 'cuenta',
    q: '¿Cómo cuidan mis datos?',
    a: 'Solo usamos tus datos para gestionar tus reservas, pagos y Green Points. No guardamos los datos de tu tarjeta y las reseñas se muestran con tu nombre y la inicial del apellido. Más detalles en la <b>Política de Privacidad</b>.',
    keywords: 'privacidad datos seguridad',
  },
];

/** Normaliza texto para buscar sin importar mayúsculas ni tildes. */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/<[^>]+>/g, ' ');

/** Busca por palabras en la pregunta, la respuesta y las palabras clave. */
export function searchFaqs(query: string, cat?: FaqCategoryId | 'todas'): Faq[] {
  const words = norm(query).split(/\s+/).filter((w) => w.length > 1);
  return FAQS.filter((f) => {
    if (cat && cat !== 'todas' && f.cat !== cat) return false;
    if (words.length === 0) return true;
    const hay = norm(`${f.q} ${f.a} ${f.keywords ?? ''}`);
    return words.every((w) => hay.includes(w));
  });
}

export const faqsByCategory = (cat: FaqCategoryId) => FAQS.filter((f) => f.cat === cat);
export const faqById = (id: string) => FAQS.find((f) => f.id === id);
export const categoryLabel = (id: FaqCategoryId) => FAQ_CATEGORIES.find((c) => c.id === id)?.label ?? id;
