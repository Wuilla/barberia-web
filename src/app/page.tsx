'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Scissors, Calendar, Clock, User, Phone, CheckCircle2, AlertCircle, MessageCircle } from 'lucide-react';

interface Servicio {
  id: string;
  nombre: string;
  duracion: number;
  precio: number;
}

interface CitaOcupada {
  fecha_hora: string;
  duracion_minutos: number;
}

interface DiaOption {
  iso: string;
  etiquetaDia: string;
  numero: string;
  mes: string;
}

const SERVICIOS: Servicio[] = [
  { id: 'corte', nombre: 'Corte', duracion: 60, precio: 8 },
  { id: 'barba', nombre: 'Perfilado de Barba', duracion: 60, precio: 5 },
  { id: 'corte-barba', nombre: 'Corte + Perfilado de Barba', duracion: 60, precio: 13 },
];

const HORA_APERTURA = 12;
const HORA_CIERRE = 20;

const generarProximosDias = (cantidad = 7): DiaOption[] => {
  const dias: DiaOption[] = [];
  const nombresDias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const nombresMeses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  for (let i = 0; i < cantidad; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().split('T')[0];
    dias.push({
      iso,
      etiquetaDia: i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : nombresDias[d.getDay()],
      numero: String(d.getDate()),
      mes: nombresMeses[d.getMonth()],
    });
  }
  return dias;
};

export default function Home() {
  const [servicioSel, setServicioSel] = useState<Servicio>(SERVICIOS[0]);
  const [diasDisponibles, setDiasDisponibles] = useState<DiaOption[]>([]);
  const [fecha, setFecha] = useState<string>('');
  const [horaSel, setHoraSel] = useState<string>('');
  const [horaTextoSel, setHoraTextoSel] = useState<string>('');
  const [nombre, setNombre] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [citasDelDia, setCitasDelDia] = useState<CitaOcupada[]>([]);
  const [cargandoHoras, setCargandoHoras] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [citaCreadaId, setCitaCreadaId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const dias = generarProximosDias(7);
    setDiasDisponibles(dias);
    if (dias.length > 0) {
      setFecha(dias[0].iso);
    }
  }, []);

  useEffect(() => {
    if (!fecha) return;
    const cargarDisponibilidad = async () => {
      setCargandoHoras(true);
      setHoraSel('');
      setHoraTextoSel('');
      const inicioDia = `${fecha}T00:00:00`;
      const finDia = `${fecha}T23:59:59`;

      const { data, error } = await supabase
        .from('citas')
        .select('fecha_hora, duracion_minutos')
        .neq('estado', 'cancelada')
        .gte('fecha_hora', inicioDia)
        .lte('fecha_hora', finDia);

      if (!error && data) {
        setCitasDelDia(data);
      }
      setCargandoHoras(false);
    };

    cargarDisponibilidad();
  }, [fecha]);

  const generarBloquesDisponibles = () => {
    const bloques: string[] = [];
    const ahora = new Date();

    for (let h = HORA_APERTURA; h < HORA_CIERRE; h++) {
      const inicioPropuesto = new Date(`${fecha}T${String(h).padStart(2, '0')}:00:00`);
      const finPropuesto = new Date(inicioPropuesto.getTime() + servicioSel.duracion * 60000);

      if (inicioPropuesto <= ahora) continue;

      const cierreDia = new Date(`${fecha}T${String(HORA_CIERRE).padStart(2, '0')}:00:00`);
      if (finPropuesto > cierreDia) continue;

      const hayChoque = citasDelDia.some((cita) => {
        const inicioExistente = new Date(cita.fecha_hora);
        const finExistente = new Date(inicioExistente.getTime() + cita.duracion_minutos * 60000);
        return inicioPropuesto < finExistente && finPropuesto > inicioExistente;
      });

      if (!hayChoque) {
        const hora12 = h > 12 ? h - 12 : h;
        const ampm = h >= 12 ? 'PM' : 'AM';
        bloques.push(`${String(h).padStart(2, '0')}:00|${hora12}:00 ${ampm}`);
      }
    }
    return bloques;
  };

  const formatearWhatsApp = (num: string) => {
    const limpio = num.replace(/\D/g, '');
    if (limpio.startsWith('0')) return '58' + limpio.slice(1);
    if (!limpio.startsWith('58')) return '58' + limpio;
    return limpio;
  };

  const manejarReserva = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!horaSel || !nombre.trim() || !whatsapp.trim()) {
      setErrorMsg('Completa todos los campos y elige una hora.');
      return;
    }

    const numeroFinal = formatearWhatsApp(whatsapp);
    if (numeroFinal.length < 12) {
      setErrorMsg('Ingresa un número de WhatsApp válido (ej. 04121234567).');
      return;
    }

    setEnviando(true);
    const fechaHoraISO = new Date(`${fecha}T${horaSel}:00`).toISOString();

    const { data, error } = await supabase
      .from('citas')
      .insert([
        {
          cliente_nombre: nombre.trim(),
          cliente_whatsapp: numeroFinal,
          servicio: servicioSel.nombre,
          duracion_minutos: servicioSel.duracion,
          fecha_hora: fechaHoraISO,
          estado: 'pendiente',
        },
      ])
      .select()
      .single();

    setEnviando(false);

    if (error) {
      setErrorMsg(`Error al guardar la cita: ${error.message}`);
      return;
    }

    setCitaCreadaId(data.id);
  };

  const obtenerLinkWhatsAppBarbero = () => {
    const numBarbero = process.env.NEXT_PUBLIC_BARBERO_WHATSAPP || '';
    const mensaje = `Hola! Acabo de agendar una cita:\n• *Nombre:* ${nombre.trim()}\n• *Servicio:* ${servicioSel.nombre} ($${servicioSel.precio})\n• *Fecha:* ${fecha}\n• *Hora:* ${horaTextoSel}`;
    return `https://wa.me/${numBarbero}?text=${encodeURIComponent(mensaje)}`;
  };

  const bloquesLibres = fecha ? generarBloquesDisponibles() : [];

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-center">
          <div className="flex items-center gap-2">
            <Scissors className="w-6 h-6 text-amber-500" />
            <span className="font-bold text-lg tracking-wide">BARBER STUDIO</span>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-8">
        <section className="text-center mb-10">
          <h1 className="text-3xl sm:text-4xl font-extrabold mb-3">
            Reserva tu corte sin esperar
          </h1>
          <p className="text-zinc-400 text-sm sm:text-base max-w-xl mx-auto">
            Elige tu servicio y bloquea tu hora. Atendemos desde las 8:00 PM hasta las 10:00 PM.
          </p>
        </section>

        {citaCreadaId ? (
          <div className="bg-zinc-900 border border-emerald-500/40 rounded-2xl p-6 text-center space-y-5">
            <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto" />
            <h2 className="text-2xl font-bold">¡Cita Reservada!</h2>
            <p className="text-zinc-300 text-sm">
              Te esperamos el <span className="font-semibold text-white">{fecha}</span> a las{' '}
              <span className="font-semibold text-amber-400">{horaTextoSel}</span> para tu{' '}
              <span className="font-semibold text-white">{servicioSel.nombre}</span>.
            </p>
            <p className="text-xs text-zinc-400 bg-zinc-950 p-3 rounded-lg">
              Puedes gestionar tu reserva o enviarle tu comprobante directo al WhatsApp del barbero.
            </p>
            <div className="pt-2 flex flex-col gap-3">
              <a
                href={`/confirmar/${citaCreadaId}`}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition flex items-center justify-center gap-2"
              >
                Ver / Gestionar mi cita
              </a>
              <a
                href={obtenerLinkWhatsAppBarbero()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-base transition flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-5 h-5" />
                Enviar aviso por WhatsApp
              </a>
              <button
                onClick={() => {
                  setCitaCreadaId(null);
                  setHoraSel('');
                  setHoraTextoSel('');
                  setNombre('');
                  setWhatsapp('');
                }}
                className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-sm transition"
              >
                Agendar otra cita
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={manejarReserva} className="space-y-8">
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-500">
                1. Elige el servicio
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {SERVICIOS.map((srv) => {
                  const activo = servicioSel.id === srv.id;
                  return (
                    <button
                      type="button"
                      key={srv.id}
                      onClick={() => setServicioSel(srv)}
                      className={`p-4 rounded-xl border text-left transition flex justify-between items-center ${
                        activo
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-sm">{srv.nombre}</p>
                        <p className="text-xs text-zinc-400 mt-1">1 hora</p>
                      </div>
                      <span className="font-bold text-amber-400">${srv.precio}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-500">
                2. Fecha y Hora disponible
              </h2>

              <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl space-y-5">
                <div>
                  <label className="block text-xs text-zinc-400 mb-2.5 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-500" /> Selecciona el día
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {diasDisponibles.map((dia) => {
                      const seleccionado = fecha === dia.iso;
                      return (
                        <button
                          type="button"
                          key={dia.iso}
                          onClick={() => setFecha(dia.iso)}
                          className={`flex flex-col items-center justify-center min-w-[74px] py-2.5 px-2 rounded-xl border transition shrink-0 ${
                            seleccionado
                              ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-md shadow-amber-500/20'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                          }`}
                        >
                          <span className={`text-[11px] font-medium uppercase ${seleccionado ? 'text-zinc-900' : 'text-zinc-400'}`}>
                            {dia.etiquetaDia}
                          </span>
                          <span className="text-xl font-extrabold leading-tight">
                            {dia.numero}
                          </span>
                          <span className={`text-[10px] uppercase ${seleccionado ? 'text-zinc-900' : 'text-zinc-500'}`}>
                            {dia.mes}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-2.5 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-500" /> Horas libres (bloques de 1 hora)
                  </label>

                  {cargandoHoras ? (
                    <p className="text-xs text-zinc-500">Consultando agenda...</p>
                  ) : bloquesLibres.length === 0 ? (
                    <p className="text-xs text-red-400">
                      No hay cupos disponibles en la fecha elegida.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {bloquesLibres.map((item) => {
                        const [valor24, texto12] = item.split('|');
                        return (
                          <button
                            type="button"
                            key={valor24}
                            onClick={() => {
                              setHoraSel(valor24);
                              setHoraTextoSel(texto12);
                            }}
                            className={`py-2.5 rounded-lg text-sm font-medium border transition ${
                              horaSel === valor24
                                ? 'bg-amber-500 text-zinc-950 border-amber-500 font-bold'
                                : 'bg-zinc-950 border-zinc-800 hover:border-zinc-600'
                            }`}
                          >
                            {texto12}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-500">
                3. Datos para confirmar cita
              </h2>
              <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-amber-500" /> Tu nombre
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Carlos Pérez"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-amber-500" /> WhatsApp (para confirmar)
                  </label>
                  <input
                    type="tel"
                    placeholder="Ej. 04121234567"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </section>

            {errorMsg && (
              <div className="flex items-center gap-2 text-red-400 text-sm bg-red-950/40 border border-red-900 p-3 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold text-base transition shadow-lg shadow-amber-500/10"
            >
              {enviando ? 'Agendando...' : 'Confirmar Reserva'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
