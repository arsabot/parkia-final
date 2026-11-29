import React from 'react';
import { 
  X, 
  Sparkles, 
  Leaf, 
  Trees, 
  Accessibility, 
  CheckCircle2, 
  HelpCircle, 
  AlertCircle, 
  MapPin, 
  Award,
  CalendarCheck,
  QrCode,
  TrendingUp,
  Percent
} from 'lucide-react';
import { Modal } from '../common/Modal';

interface ParkForGoodModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ParkForGoodModal: React.FC<ParkForGoodModalProps> = ({ isOpen, onClose }) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="" maxWidth="5xl">
      <div className="space-y-6 sm:space-y-7 text-slate-800 dark:text-slate-100">
        
        {/* Hero Header */}
        <div className="bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 -m-4 sm:-m-6 mb-5 sm:mb-6 p-6 sm:p-8 rounded-t-2xl sm:rounded-t-3xl text-white relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-44 h-44 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute left-1/2 top-0 w-64 h-32 bg-teal-300/10 rounded-full blur-3xl pointer-events-none" />
          
          {/* Boton de cierre accesible */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 rounded-full bg-black/25 hover:bg-black/45 active:bg-black/60 text-white/90 hover:text-white transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 z-10"
            aria-label="Cerrar modal de Park for Good"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
          </button>

          <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 rounded-full text-xs font-bold text-emerald-300 uppercase tracking-widest mb-3">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Programa Park for Good</span>
          </div>

          <h2 id="park-for-good-modal-title" className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white pr-10">
            Reservá, llegá directo y sumá Green Points
          </h2>
          
          <p className="text-emerald-50 text-sm sm:text-base mt-2.5 max-w-3xl leading-relaxed">
            Sabemos que dar vueltas buscando lugar para estacionar gasta tiempo y combustible, y genera emisiones de CO₂ que se pueden evitar. <strong className="text-white">Park for Good</strong> es el programa de Parkia que premia a quienes reservan con anticipación y van directo al estacionamiento.
          </p>
        </div>

        {/* 1. Cómo funciona */}
        <section aria-labelledby="como-funciona-title" className="space-y-3.5">
          <h3 id="como-funciona-title" className="text-base sm:text-lg font-bold flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 inline-flex items-center justify-center text-xs font-black">
              1
            </span>
            Cómo funciona paso a paso
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Paso 1 */}
            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark border border-slate-200 dark:border-parkia-line-dark rounded-2xl flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black text-brand-600 dark:text-brand-400 uppercase tracking-wider">
                    Paso 1
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                    <CalendarCheck className="w-4 h-4" />
                  </div>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mb-1">
                  Reservá tu lugar
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Elegí tu cochera en la app de Parkia antes de salir de tu casa o trabajo.
                </p>
              </div>
            </div>

            {/* Paso 2 */}
            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark border border-slate-200 dark:border-parkia-line-dark rounded-2xl flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black text-brand-600 dark:text-brand-400 uppercase tracking-wider">
                    Paso 2
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                  </div>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mb-1">
                  Llegá directo
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Manejá sin dar vueltas y mostrá tu código QR en la entrada de la garita.
                </p>
              </div>
            </div>

            {/* Paso 3 */}
            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark border border-slate-200 dark:border-parkia-line-dark rounded-2xl flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black text-brand-600 dark:text-brand-400 uppercase tracking-wider">
                    Paso 3
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mb-1">
                  Sumá puntos
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Al completar tu estadía, los Green Points se acreditan automáticamente a tu cuenta.
                </p>
              </div>
            </div>

            {/* Paso 4 */}
            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark border border-slate-200 dark:border-parkia-line-dark rounded-2xl flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black text-brand-600 dark:text-brand-400 uppercase tracking-wider">
                    Paso 4
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Percent className="w-4 h-4" />
                  </div>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mb-1">
                  10% de descuento
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Al alcanzar 100 puntos, se aplica un 10% de ahorro directo en tu siguiente reserva.
                </p>
              </div>
            </div>

            {/* Paso 5 */}
            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark border border-slate-200 dark:border-parkia-line-dark rounded-2xl flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black text-brand-600 dark:text-brand-400 uppercase tracking-wider">
                    Paso 5
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mb-1">
                  Medí tu impacto
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Revisá tus estadísticas de CO₂ y km evitados y lo aportado a las causas en "Mis Reservas".
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Cuánto ahorrás & 3. Cuándo se suman */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 2. Cuánto ahorrás */}
          <section aria-labelledby="cuanto-ahorras-title" className="p-5 sm:p-6 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/90 dark:border-emerald-900/50 rounded-2xl space-y-3.5 flex flex-col justify-between">
            <div>
              <h3 id="cuanto-ahorras-title" className="text-base font-bold flex items-center gap-2 text-emerald-900 dark:text-emerald-300">
                <span className="w-5 h-5 rounded-full bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200 inline-flex items-center justify-center text-xs font-black">
                  2
                </span>
                Cuánto ahorrás por reserva directa
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed mt-1.5">
                Buscar estacionamiento en CABA demora en promedio <strong>20 minutos</strong>. En ese lapso se recorren unos <strong>5 km</strong> y se emite <strong>1 kg de CO₂</strong> innecesario. Usamos esa métrica para calcular tu impacto positivo:
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center pt-1">
              <div className="p-3 bg-white dark:bg-parkia-card-dark rounded-xl border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs">
                <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto mb-1" />
                <span className="text-xl font-black text-emerald-700 dark:text-emerald-300 block">5 km</span>
                <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">no recorridos</span>
              </div>
              <div className="p-3 bg-white dark:bg-parkia-card-dark rounded-xl border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs">
                <Leaf className="w-4 h-4 text-teal-600 dark:text-teal-400 mx-auto mb-1" />
                <span className="text-xl font-black text-teal-700 dark:text-teal-300 block">1 kg</span>
                <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">CO₂ evitado</span>
              </div>
              <div className="p-3 bg-white dark:bg-parkia-card-dark rounded-xl border border-emerald-200/80 dark:border-emerald-800/80 shadow-xs">
                <Award className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                <span className="text-xl font-black text-amber-600 dark:text-amber-400 block">+10</span>
                <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">Green Points</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              * Estimaciones promedio basadas en estudios de tránsito y movilidad urbana de CABA (Clarín e iProfesional).
            </p>
          </section>

          {/* 3. Cuándo se suman los puntos */}
          <section aria-labelledby="cuando-se-suman-title" className="p-5 sm:p-6 bg-slate-50 dark:bg-parkia-card-dark border border-slate-200 dark:border-parkia-line-dark rounded-2xl space-y-3.5 flex flex-col justify-between">
            <div>
              <h3 id="cuando-se-suman-title" className="text-base font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center text-xs font-black">
                  3
                </span>
                Cuándo se suman los puntos
              </h3>
              
              <ul className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-2.5 mt-2">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>El encargado del estacionamiento escanea y valida tu código QR de reserva al ingresar.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>Tu reserva finaliza con normalidad en fecha y horario programado.</span>
                </li>
                <li className="flex items-start gap-2.5 text-rose-700 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/20 p-2.5 rounded-xl border border-rose-200/70 dark:border-rose-900/40">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Si no asistís o cancelás la reserva, no se otorgan puntos. En caso de reembolso posterior, se descuentan sin generar saldo negativo.</span>
                </li>
              </ul>
            </div>
            
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Podés consultar el historial detallado de movimientos en cualquier momento desde tu panel de reservas.
            </p>
          </section>
        </div>

        {/* 4. Propuesta de valor "For Good" */}
        <section aria-labelledby="causas-title" className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 id="causas-title" className="text-base sm:text-lg font-bold flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 inline-flex items-center justify-center text-xs font-black">
                4
              </span>
              Propuesta "For Good": Las dos causas sociales
            </h3>
            <span className="self-start sm:self-auto text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-300/60 dark:border-emerald-800">
              Cada causa recibe el 5% de la comisión de Parkia
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            Una parte de la comisión de servicio de Parkia se destina a dos causas esenciales. <strong>Al usuario no se le cobra ningún extra y el estacionamiento conserva intacto el 100% de su tarifa acordada (85%)</strong>. Las donaciones salen íntegramente del margen de Parkia en cada reserva directa confirmada.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Causa 1: Ambiente */}
            <div className="p-4 sm:p-5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold text-sm sm:text-base">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <Trees className="w-4 h-4" />
                </div>
                <span>Ambiente: Reforestación nativa</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Apoyamos a iniciativas ambientales para plantar árboles de especies nativas en distintas regiones de Argentina, restaurando ecosistemas locales y capturando carbono a largo plazo.
              </p>
              <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold pt-1 flex items-center gap-1.5 flex-wrap">
                <span className="opacity-75">ONGs aliadas:</span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-200/60 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200">Plantarse</span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-200/60 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200">PlantArg</span>
              </div>
            </div>

            {/* Causa 2: Inclusión */}
            <div className="p-4 sm:p-5 bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-sky-900 dark:text-sky-200 font-bold text-sm sm:text-base">
                <div className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                  <Accessibility className="w-4 h-4" />
                </div>
                <span>Inclusión: Accesibilidad universal</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Apoyamos a organizaciones que promueven la accesibilidad integral para personas con discapacidad motriz, visual, auditiva e intelectual, eliminando barreras arquitectónicas y de información.
              </p>
              <div className="text-[11px] text-sky-800 dark:text-sky-300 font-semibold pt-1 flex items-center gap-1.5 flex-wrap">
                <span className="opacity-75">ONGs aliadas:</span>
                <span className="px-2 py-0.5 rounded-md bg-sky-200/60 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200">Fundación Rumbos</span>
                <span className="px-2 py-0.5 rounded-md bg-sky-200/60 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200">Fundación TINC</span>
                <span className="px-2 py-0.5 rounded-md bg-sky-200/60 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200">Acceso Ya</span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Preguntas Frecuentes */}
        <section aria-labelledby="faq-title" className="space-y-3.5 pt-2 border-t border-slate-200 dark:border-parkia-line-dark">
          <h3 id="faq-title" className="text-base sm:text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-white">
            <HelpCircle className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            Preguntas Frecuentes
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs sm:text-sm">
            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark rounded-xl border border-slate-200 dark:border-parkia-line-dark flex flex-col justify-between">
              <div>
                <strong className="text-slate-900 dark:text-white block mb-1.5 text-xs sm:text-sm">
                  ¿Para qué sirven los Green Points?
                </strong>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-xs">
                  Al acumular 100 puntos obtenés automáticamente un 10% de descuento en tu siguiente reserva. Además, cada reserva aporta a causas ambientales y de inclusión sin costo para vos.
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark rounded-xl border border-slate-200 dark:border-parkia-line-dark flex flex-col justify-between">
              <div>
                <strong className="text-slate-900 dark:text-white block mb-1.5 text-xs sm:text-sm">
                  ¿Compensa mi huella de carbono?
                </strong>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-xs">
                  <strong>No.</strong> Park for Good no es un mercado de compensación: premia evitar dar vueltas innecesarias en auto. El aporte a las ONGs es un compromiso social complementario de Parkia.
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-parkia-card-dark rounded-xl border border-slate-200 dark:border-parkia-line-dark flex flex-col justify-between">
              <div>
                <strong className="text-slate-900 dark:text-white block mb-1.5 text-xs sm:text-sm">
                  ¿Los números son exactos?
                </strong>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-xs">
                  Son estimaciones referenciales basadas en estudios de tránsito (20 min de búsqueda = ~5 km recorridos y ~1 kg de CO₂ emitido), no una telemetría en tiempo real del vehículo.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Footer accesible para cerrar */}
        <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-parkia-line-dark">
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Cada reserva anticipada contribuye a una ciudad con menos congestión y mayor inclusión.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs sm:text-sm transition-colors shadow-sm cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Entendido
          </button>
        </div>

      </div>
    </Modal>
  );
};
