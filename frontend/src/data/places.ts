// Barrios y puntos de referencia de CABA (los mismos que usa el asistente en
// backend/apps/assistant/tools.py). Sirven para calcular la distancia al destino.
export interface Place {
  name: string;
  lat: number;
  lng: number;
}

export const PLACES: Place[] = [
  { name: 'Obelisco', lat: -34.6037, lng: -58.3816 },
  { name: 'Microcentro', lat: -34.6037, lng: -58.3772 },
  { name: 'Av. Corrientes', lat: -34.6037, lng: -58.3816 },
  { name: 'San Nicolás', lat: -34.6033, lng: -58.3817 },
  { name: 'Tribunales', lat: -34.6025, lng: -58.3862 },
  { name: 'Congreso', lat: -34.6096, lng: -58.3925 },
  { name: 'Retiro', lat: -34.5915, lng: -58.3746 },
  { name: 'Plaza San Martín', lat: -34.5955, lng: -58.3755 },
  { name: 'Puerto Madero', lat: -34.611, lng: -58.3627 },
  { name: 'San Telmo', lat: -34.6212, lng: -58.3731 },
  { name: 'Recoleta', lat: -34.5875, lng: -58.3974 },
  { name: 'Palermo', lat: -34.5889, lng: -58.4306 },
  { name: 'Palermo Soho', lat: -34.5885, lng: -58.4283 },
  { name: 'Belgrano', lat: -34.5627, lng: -58.4583 },
  { name: 'Av. Cabildo', lat: -34.5614, lng: -58.4568 },
  { name: 'Núñez', lat: -34.5446, lng: -58.4614 },
  { name: 'Colegiales', lat: -34.5745, lng: -58.4489 },
  { name: 'Villa Crespo', lat: -34.599, lng: -58.438 },
  { name: 'Caballito', lat: -34.6189, lng: -58.4425 },
  { name: 'Almagro', lat: -34.6047, lng: -58.4206 },
  { name: 'Once', lat: -34.609, lng: -58.406 },
  { name: 'Balvanera', lat: -34.609, lng: -58.406 },
  { name: 'Abasto', lat: -34.6037, lng: -58.4106 },
];

export const POPULAR_PLACES = ['Obelisco', 'Palermo', 'Recoleta', 'Puerto Madero', 'Congreso', 'Belgrano', 'San Telmo'];
