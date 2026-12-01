// "Cómo funciona Park for Good": 3 pasos, lo que evita cada llegada directa y las
// dos causas. Las reglas y aclaraciones quedan plegadas en "Términos y condiciones".
// Se abre desde Mis reservas, Mi perfil y la landing.
import React from 'react';
import { Link } from 'react-router-dom';
import { Accessibility, ChevronDown, Trees } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

interface ParkForGoodModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS = [
  { title: 'Reservá y llegá directo', text: 'Reservá antes de salir y andá derecho al estacionamiento.' },
  { title: 'Validá tu QR al entrar', text: 'Cuando termina la reserva, sumás 10 Green Points.' },
  { title: 'Con 100 puntos, 10% OFF', text: 'El descuento se aplica solo en tu próxima reserva.' },
];

const SAVINGS = [
  { value: '20 min', label: 'de búsqueda' },
  { value: '5 km', label: 'de vueltas' },
  { value: '0,5 L', label: 'de nafta' },
  { value: '1 kg', label: 'de CO₂' },
];

const FINE_PRINT = [
  'Si cancelás o no vas, no sumás puntos.',
  'Si una reserva se reembolsa, se descuentan sus puntos. El saldo nunca queda negativo.',
  'Son estimaciones iguales para todas las reservas: 20 minutos de búsqueda (según iProfesional) equivalen a unos 5 km de vueltas, que gastan 0,5 L de nafta y emiten 1 kg de CO₂. No miden tu auto.',
  'Park for Good no compensa tu huella de carbono: premia que evites dar vueltas. La donación a las causas es aparte.',
  'El estacionamiento recibe el 80% de cada reserva. El descuento y la donación salen de la comisión de PARKIA (20%).',
  'ONGs posibles: Plantarse y PlantArg (ambiente); Fundación Rumbos, Fundación TINC y Acceso Ya (inclusión).',
  'Esta versión es una demo: no se transfirió dinero real a ninguna ONG.',
];

const subTitle = 'text-[15px] font-bold text-[var(--pk-tx)]';

export const ParkForGoodModal: React.FC<ParkForGoodModalProps> = ({ isOpen, onClose }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Cómo funciona Park for Good" maxWidth="lg">
    <div className="space-y-6 text-[15px] leading-relaxed text-[var(--pk-tx2)]">
      <p>
        Dar vueltas buscando dónde estacionar gasta tiempo y combustible. Si reservás y llegás directo, te premiamos con
        Green Points.
      </p>

      <ol className="space-y-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-extrabold text-emerald-700 dark:text-emerald-400"
            >
              {i + 1}
            </span>
            <div>
              <p className={subTitle}>{step.title}</p>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div>
        <h4 className={subTitle}>Cada llegada directa evita</h4>
        <dl className="mt-3 grid grid-cols-2 gap-y-4 text-center sm:grid-cols-4">
          {SAVINGS.map((s, i) => (
            <div
              key={s.label}
              className={`flex flex-col-reverse px-2 ${i % 2 ? 'border-l' : ''} ${i === 2 ? 'sm:border-l' : ''} border-[rgba(var(--pk-fg-rgb),0.1)]`}
            >
              <dt className="text-sm">{s.label}</dt>
              <dd className="text-xl font-extrabold text-[var(--pk-tx)] tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <h4 className={subTitle}>Dos causas, sin costo para vos</h4>
        <p className="mt-1">PARKIA destina el 5% de su comisión en total: 2,5% para cada causa.</p>
        <ul className="mt-3 space-y-2">
          <li className="flex items-center gap-2.5">
            <Trees className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>
              <b className="font-bold text-[var(--pk-tx)]">Ambiente:</b> árboles nativos de Argentina.
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <Accessibility className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>
              <b className="font-bold text-[var(--pk-tx)]">Inclusión:</b> accesibilidad universal.
            </span>
          </li>
        </ul>
      </div>

      <details className="group border-t border-[rgba(var(--pk-fg-rgb),0.1)] pt-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg font-bold text-[var(--pk-tx)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 [&::-webkit-details-marker]:hidden">
          Términos y condiciones
          <ChevronDown
            className="h-5 w-5 shrink-0 text-[var(--pk-tx3)] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
          {FINE_PRINT.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <Link
          to="/terminos"
          onClick={onClose}
          className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-[var(--pk-acc)] underline underline-offset-4"
        >
          Ver los Términos y Condiciones completos
        </Link>
      </details>

      <div className="flex justify-end">
        <Button variant="primary" onClick={onClose} className="w-full whitespace-nowrap sm:w-auto sm:min-w-[160px]">
          Entendido
        </Button>
      </div>
    </div>
  </Modal>
);
