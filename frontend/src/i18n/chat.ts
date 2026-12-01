// Textos del chat de ParkIA en inglés.
// Las opciones rápidas (chips) tienen una clave interna en español (es lo que usan los manejadores
// y lo que devuelve el backend); acá está cómo se muestran cuando la página está en inglés.

export const CHIP_EN: Record<string, string> = {
  // Conductor
  '🎯 Recomendame un estacionamiento': '🎯 Recommend a parking spot',
  'Recomendame un estacionamiento': 'Recommend a parking spot',
  '✨ Encontrá tu lugar ideal': '✨ Find your ideal spot',
  'Encontrá tu lugar ideal': 'Find your ideal spot',
  '¿Cuál fue mi última reserva?': 'What was my last booking?',
  '¿Tengo reservas hoy?': 'Do I have bookings today?',
  '🌱 Green Points y Park for Good': '🌱 Green Points and Park for Good',
  'Green Points': 'Green Points',
  'Cómo reservar': 'How to book',
  'Problemas con un pago': 'Payment problems',
  'Presentar un reclamo': 'File a claim',
  'Ver mi reclamo': 'Check my claim',
  'Preguntas frecuentes': 'FAQ',
  'Hablar con una persona': 'Talk to a person',
  'Iniciar sesión': 'Log in',
  'Menú': 'Menu',
  'Cancelar': 'Cancel',
  '📍 Usar mi ubicación': '📍 Use my location',
  'Algo más barato': 'Something cheaper',
  'Más cerca': 'Closer',
  'Tarifas y garages': 'Rates and garages',
  'Cancelar o modificar': 'Cancel or change',
  // Dueño de garaje
  '¿Cuántas reservas tengo hoy?': 'How many bookings do I have today?',
  'Ocupación actual de mi garaje': 'Current occupancy of my garage',
  'Ingresos y lo que me liquidan': 'Revenue and my payout',
  'Próximos ingresos': 'Upcoming arrivals',
  'Cómo sumo otro estacionamiento': 'How do I add another parking lot',
  // Super Admin
  'Resumen del día': 'Daily summary',
  'Reservas totales y ocupación': 'Total bookings and occupancy',
  'Ingresos y comisión de PARKIA': 'Revenue and PARKIA commission',
  'Garajes activos': 'Active garages',
  'Últimas reservas canceladas': 'Latest cancelled bookings',
  // Preguntas frecuentes
  '¿Cómo buscar y reservar un lugar?': 'How do I search and book a spot?',
  '¿Cómo pagar con Mercado Pago?': 'How do I pay with Mercado Pago?',
  '¿Cómo ingreso con el código QR?': 'How do I enter with the QR code?',
  '¿Qué pasa si llego antes o después?': 'What if I arrive early or late?',
  '¿Cómo cancelar y pedir reembolso?': 'How do I cancel and get a refund?',
  '¿Hay cocheras con carga eléctrica o techadas?': 'Are there covered spots or EV chargers?',
  '¿Cómo registro mi estacionamiento en PARKIA?': 'How do I list my parking lot on PARKIA?',
  'Ver garages y tarifas': 'See garages and rates',
  '¿Cómo hablo con soporte humano?': 'How do I talk to human support?',
  // Green Points
  '¿Cuántos puntos tengo?': 'How many points do I have?',
  '¿Cuántos puntos me faltan?': 'How many points do I need?',
  '¿Ya recibí mi descuento?': 'Did I get my discount?',
  '¿Qué reservas me generaron puntos?': 'Which bookings earned me points?',
  // Matching
  'Hasta $3.500': 'Up to $3,500',
  'Hasta $4.000': 'Up to $4,000',
  'Hasta $4.500': 'Up to $4,500',
  'Hasta $5.000': 'Up to $5,000',
  'Sin límite': 'No limit',
  'A menos de 500 m': 'Under 500 m',
  'Hasta 1 km': 'Up to 1 km',
  'Hasta 2 km': 'Up to 2 km',
  'Hasta 5 km': 'Up to 5 km',
  'Sí, lo necesito': 'Yes, I need it',
  'No me importa': "I don't mind",
  '📍 Mi ubicación': '📍 My location',
  'Sin destino': 'No destination',
  'Ver todos en el mapa': 'See all on the map',
  // Pagos y reclamos
  'Cobro duplicado': 'Double charge',
  'Pago rechazado': 'Payment declined',
  'No recibí el comprobante': "I didn't get the receipt",
  'Reembolso': 'Refund',
  'Pago': 'Payment',
  'Reserva': 'Booking',
  'Garage o servicio': 'Garage or service',
  'App o web': 'App or website',
  'Otro': 'Other',
  'No lo tengo': "I don't have it",
  'Enviar reclamo': 'Send claim',
  // Recomendación
  '🎯 Mejor opción (IA)': '🎯 Best option (AI)',
  '💰 Más económico': '💰 Cheapest',
  '🛡️ Techado y seguro': '🛡️ Covered and secure',
  '⚡ Con carga EV': '⚡ With EV charging',
  '♿ Accesible CUD': '♿ Accessible (CUD)',
  '⭐ Mejor valorado': '⭐ Top rated',
};

const CHIP_ES: Record<string, string> = Object.fromEntries(Object.entries(CHIP_EN).map(([es, en]) => [en.toLowerCase(), es]));

/** Cómo se muestra una opción en el idioma actual ("Reservar X" incluido). */
export function chipLabel(key: string, lang: 'es' | 'en'): string {
  if (lang !== 'en') return key;
  if (key.startsWith('Reservar ')) return 'Book ' + key.slice('Reservar '.length);
  return CHIP_EN[key] ?? key;
}

/** Si el usuario escribe en inglés exactamente una opción, se usa su clave interna. */
export function chipKey(text: string): string {
  return CHIP_ES[text.trim().toLowerCase()] ?? text;
}

/** Pedidos en lenguaje natural que se le mandan a Gemini por cada chip de recomendación. */
export const AI_CHIP_PROMPTS_EN: Record<string, string> = {
  '🎯 Recomendame un estacionamiento': 'Recommend the best parking spot for me right now.',
  'Recomendame un estacionamiento': 'Recommend the best parking spot for me right now.',
  '🎯 Mejor opción (IA)': 'Recommend the best parking spot for me right now.',
  '💰 Más económico': 'I want the cheapest option nearby.',
  '🛡️ Techado y seguro': 'I want a covered and secure parking lot.',
  '⚡ Con carga EV': 'I need a parking lot with EV charging.',
  '♿ Accesible CUD': 'I need an accessible spot.',
  '⭐ Mejor valorado': 'I want the best rated parking lot nearby.',
};

/** Preguntas de Green Points y Park for Good (data/faqs.ts) en inglés. */
export const GP_FAQ_EN: Record<string, { q: string; a: string }> = {
  'que-son-green-points': {
    q: 'What are Green Points?',
    a: 'They are the points PARKIA gives you for <b>booking before you leave and driving straight</b> to your spot, without circling the block. Each validated booking adds <b>10 Green Points</b> and, once you reach <b>100</b>, you get <b>10% off</b> your next booking.',
  },
  'como-consigo-puntos': {
    q: 'How do I earn points?',
    a: '<ol><li>Book your spot on PARKIA.</li><li>When you arrive, show your <b>QR code</b> at the gate to validate your entry.</li><li>When the booking ends, you get <b>+10 Green Points</b>.</li></ol>Each booking counts only once. Cancelled bookings, or bookings with no recorded entry, do not earn points.',
  },
  'cuanto-descuento': {
    q: 'How much discount can I get?',
    a: 'With <b>100 Green Points</b> you get <b>10% off</b> your next booking. Using it takes 100 points from your balance. PARKIA pays the discount out of its commission: the parking lot still gets its full share.',
  },
  'que-es-park-for-good': {
    q: 'What is Park for Good?',
    a: "It's PARKIA's impact program. It rewards you for not circling around looking for a spot (with Green Points) and gives <b>5% of PARKIA's commission</b> to two causes, <b>2.5% each</b>: <b>Environment</b> (planting native Argentine trees) and <b>Inclusion</b> (universal accessibility for people with disabilities). Users pay nothing extra and the parking lot keeps its 80%.",
  },
  'como-se-valida': {
    q: 'How is a booking validated?',
    a: 'A booking is <b>validated</b> when the garage staff scans your <b>QR code</b> on entry (check-in) or when the operator marks it as completed in the panel. With no recorded entry, the booking does not earn Green Points.',
  },
  'cuando-se-acreditan': {
    q: 'When are points credited?',
    a: 'When the validated booking <b>ends</b>: when the garage records your exit or, if it does not, when your booking end time arrives. You see them right away in <b>My bookings</b> and in the green counter in the top bar.',
  },
  'descuento-automatico': {
    q: 'Is the discount applied automatically?',
    a: 'Yes. If you have <b>100 points or more</b>, the 10% is applied automatically to your next booking, with no codes or extra steps. You see it in the summary before confirming. If you cancel that booking, the 100 points go back to your balance.',
  },
  'calculo-co2': {
    q: 'How is the CO₂ I save calculated?',
    a: 'We use a reference value for Buenos Aires: looking for a spot takes about <b>20 minutes</b> (according to iProfesional), which is roughly <b>5 km</b> of circling, burning <b>0.5 L of fuel</b> and emitting <b>1 kg of CO₂</b>. For each validated booking we add 5 km, 0.5 L of fuel and 1 kg of CO₂ avoided. These are estimates, not measurements of your car.',
  },
};
