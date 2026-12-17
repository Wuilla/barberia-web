'use client';

import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Scissors,
  RefreshCw,
  MessageCircle,
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  CheckCheck,
  DollarSign,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';

interface Cita {
  id: string;
  cliente_nombre: string;
  cliente_whatsapp: string;
  servicio: string;
  duracion_minutos: number;
  fecha_hora: string;
  estado: 'pendiente' | 'confirmada' | 'completada' | 'cancelada';
}

const obtenerPrecioServicio = (servicio: string): number => {
  const s = servicio.toLowerCase();
  if (s.includes('corte') && s.includes('barba')) return 13;
  if (s.includes('barba')) return 5;
  return 8;
};

const obtenerFechaLocalISO = (iso: string): string => {
  const d = new Date(iso);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function AdminPanel() {
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(true);
  const [fechaFiltro, setFechaFiltro] = useState('');
  const [vista, setVista] = useState<'activas' | 'historial'>('activas');
  const [ahora, setAhora] = useState<Date | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const cargarCitas = async () => {
    setCargando(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('citas')
      .select('*')
      .order('fecha_hora', { ascending: true });

    if (!error && data) {
      setCitas(data as Cita[]);
    } else if (error) {
      setErrorMsg(`Error al cargar citas: ${error.message}`);
    }
    setCargando(false);
  };

  useEffect(() => {
    setAhora(new Date());
    cargarCitas();
  }, []);

  const cambiarEstado = async (
    id: string,
    nuevoEstado: 'confirmada' | 'completada' | 'cancelada'
  ) => {
    setErrorMsg('');
    const { error } = await supabase
      .from('citas')
      .update({ estado: nuevoEstado })
      .eq('id', id);

    if (!error) {
      setCitas((prev) =>
        prev.map((c) => (c.id === id ? { ...c, estado: nuevoEstado } : c))
      );
    } else {
      setErrorMsg(`No se pudo actualizar a "${nuevoEstado}": ${error.message}`);
    }
  };

  const resumen = useMemo(() => {
    if (!ahora) {
      return { cortesSemana: 0, dineroSemana: 0, cortesMes: 0, dineroMes: 0 };
    }

    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const inicioSemana = new Date(ahora);
    const dia = inicioSemana.getDay();
    const diff = dia === 0 ? -6 : 1 - dia; // Lunes como inicio de semana
    inicioSemana.setDate(inicioSemana.getDate() + diff);
    inicioSemana.setHours(0, 0, 0, 0);

    let cortesSemana = 0;
    let dineroSemana = 0;
    let cortesMes = 0;
    let dineroMes = 0;

    for (const c of citas) {
      if (c.estado !== 'completada') continue;
      const fechaCita = new Date(c.fecha_hora);
      const precio = obtenerPrecioServicio(c.servicio);

      if (fechaCita >= inicioMes) {
        cortesMes++;
        dineroMes += precio;
      }
      if (fechaCita >= inicioSemana) {
        cortesSemana++;
        dineroSemana += precio;
      }
    }

    return { cortesSemana, dineroSemana, cortesMes, dineroMes };
  }, [citas, ahora]);

  const citasFiltradas = useMemo(() => {
    if (!ahora) return [];

    const hoyInicio = new Date(ahora);
    hoyInicio.setHours(0, 0, 0, 0);

    return citas.filter((c) => {
      if (vista === 'activas') {
        const esActiva = c.estado === 'pendiente' || c.estado === 'confirmada';
        const esHoyOFuturo = new Date(c.fecha_hora) >= hoyInicio;
        if (!esActiva || !esHoyOFuturo) return false;
      } else {
        if (c.estado !== 'completada' && c.estado !== 'cancelada') return false;
      }

      if (fechaFiltro) {
        return obtenerFechaLocalISO(c.fecha_hora) === fechaFiltro;
      }
      return true;
    });
  }, [citas, vista, fechaFiltro, ahora]);

  const generarLinkRecordatorio = (cita: Cita) => {
    const fechaObj = new Date(cita.fecha_hora);
    const fechaTexto = fechaObj.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const horaTexto = fechaObj.toLocaleTimeString('es-VE', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const baseUrl = process.env.NEXT_PUBLIC_URL || 'http://localhost:3000';
    const linkConfirmar = `${baseUrl}/confirmar/${cita.id}`;

    const mensaje = `Hola ${cita.cliente_nombre}! Te recordamos tu cita en Barber Studio:\n• *Servicio:* ${cita.servicio}\n• *Fecha:* ${fechaTexto}\n• *Hora:* ${horaTexto}\n\nPor favor confirma si vienes o cancela aquí:\n${linkConfirmar}`;
    return `https://wa.me/${cita.cliente_whatsapp}?text=${encodeURIComponent(mensaje)}`;
  };

  const formatearFechaHora = (iso: string) => {
    const d = new Date(iso);
    return {
      fecha: d.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit' }),
      hora: d.toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    };
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scissors className="w-5 h-5 text-amber-500" />
            <span className="font-bold text-base tracking-wide">PANEL BARBERO</span>
          </div>
          <button
            onClick={cargarCitas}
            className="flex items-center gap-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Actualizar
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {errorMsg && (
          <div className="flex items-center gap-2 text-red-400 text-sm bg-red-950/40 border border-red-900 p-3 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-400 uppercase font-semibold">Esta semana</p>
              <p className="text-2xl font-extrabold text-amber-400 mt-0.5">
                ${resumen.dineroSemana}
              </p>
              <p className="text-xs text-zinc-400 mt-0.5">
                {resumen.cortesSemana} servicios completados
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-400 uppercase font-semibold">Este mes</p>
              <p className="text-2xl font-extrabold text-emerald-400 mt-0.5">
                ${resumen.dineroMes}
              </p>
              <p className="text-xs text-zinc-400 mt-0.5">
                {resumen.cortesMes} servicios completados
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
        </section>

        <div className="flex gap-2 bg-zinc-900 border border-zinc-800 p-1.5 rounded-xl">
          <button
            onClick={() => setVista('activas')}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${
              vista === 'activas'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Agenda activa
          </button>
          <button
            onClick={() => setVista('historial')}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${
              vista === 'historial'
                ? 'bg-zinc-700 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Asistidas / Historial
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-900 border border-zinc-800 p-4 rounded-xl">
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <Calendar className="w-4 h-4 text-amber-500" />
            <span>Filtrar por día:</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
              className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-amber-500"
            />
            {fechaFiltro && (
              <button
                onClick={() => setFechaFiltro('')}
                className="text-xs text-zinc-400 hover:text-white px-2"
              >
                Ver todas
              </button>
            )}
          </div>
        </div>

        {cargando ? (
          <p className="text-center text-zinc-500 text-sm py-10">Cargando citas...</p>
        ) : citasFiltradas.length === 0 ? (
          <div className="text-center py-12 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
            <Clock className="w-10 h-10 text-zinc-600 mx-auto mb-2" />
            <p className="text-zinc-400 text-sm">
              {vista === 'activas'
                ? 'No tienes citas pendientes por atender.'
                : 'Aún no hay citas en el historial.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {citasFiltradas.map((cita) => {
              const { fecha, hora } = formatearFechaHora(cita.fecha_hora);
              const colorEstado =
                cita.estado === 'completada'
                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                  : cita.estado === 'confirmada'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : cita.estado === 'cancelada'
                  ? 'bg-red-500/10 text-red-400 border-red-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30';

              return (
                <div
                  key={cita.id}
                  className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-base">{cita.cliente_nombre}</span>
                      <span
                        className={`text-[11px] uppercase font-semibold px-2 py-0.5 rounded-full border ${colorEstado}`}
                      >
                        {cita.estado === 'completada' ? 'Asistió' : cita.estado}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-300">
                      {cita.servicio}{' '}
                      <span className="text-amber-400 font-semibold">
                        (${obtenerPrecioServicio(cita.servicio)})
                      </span>
                    </p>
                    <p className="text-xs text-zinc-400">
                      📅 {fecha} • 🕒{' '}
                      <span className="text-amber-400 font-semibold">{hora}</span> • 📱 +
                      {cita.cliente_whatsapp}
                    </p>
                  </div>

                  {vista === 'activas' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => cambiarEstado(cita.id, 'completada')}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs transition"
                      >
                        <CheckCheck className="w-4 h-4" /> Ya se atendió
                      </button>
                      <a
                        href={generarLinkRecordatorio(cita)}
                        target="whatsapp_barberia"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition"
                      >
                        <MessageCircle className="w-4 h-4" /> Recordatorio
                      </a>
                      {cita.estado !== 'confirmada' && (
                        <button
                          onClick={() => cambiarEstado(cita.id, 'confirmada')}
                          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-emerald-900/60 text-emerald-400 text-xs font-medium transition"
                        >
                          <CheckCircle className="w-4 h-4" /> Confirmar
                        </button>
                      )}
                      <button
                        onClick={() => cambiarEstado(cita.id, 'cancelada')}
                        className="flex items-center gap-1 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-red-900/60 text-red-400 text-xs font-medium transition"
                      >
                        <XCircle className="w-4 h-4" /> Cancelar
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
