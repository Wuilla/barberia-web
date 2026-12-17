'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Scissors, Calendar, Clock, CheckCircle2, XCircle, AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface Cita {
  id: string;
  cliente_nombre: string;
  servicio: string;
  fecha_hora: string;
  estado: 'pendiente' | 'confirmada' | 'completada' | 'cancelada';
}

function ConfirmarCitaContenido() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';
  const [cita, setCita] = useState<Cita | null>(null);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!id) return;
    const cargarCita = async () => {
      setCargando(true);
      const { data, error } = await supabase
        .from('citas')
        .select('id, cliente_nombre, servicio, fecha_hora, estado')
        .eq('id', id)
        .single();

      if (error || !data) {
        setErrorMsg('No encontramos esta cita. Verifica el enlace o agenda una nueva.');
      } else {
        setCita(data as Cita);
      }
      setCargando(false);
    };

    cargarCita();
  }, [id]);

  const actualizarEstado = async (nuevoEstado: 'confirmada' | 'cancelada') => {
    if (!cita) return;
    setActualizando(true);
    const { error } = await supabase
      .from('citas')
      .update({ estado: nuevoEstado })
      .eq('id', cita.id);

    if (!error) {
      setCita({ ...cita, estado: nuevoEstado });
    } else {
      setErrorMsg('No se pudo actualizar el estado. Intenta de nuevo.');
    }
    setActualizando(false);
  };

  const formatearFechaHora = (iso: string) => {
    const d = new Date(iso);
    return {
      fecha: d.toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long' }),
      hora: d.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', hour12: true }),
    };
  };

  return (
    <div className="max-w-lg w-full mx-auto px-4 py-10 flex-1 flex flex-col justify-center">
      {cargando ? (
        <p className="text-center text-zinc-400 text-sm">Cargando detalles de tu cita...</p>
      ) : errorMsg ? (
        <div className="bg-zinc-900 border border-red-900/60 rounded-2xl p-6 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
          <p className="text-sm text-zinc-300">{errorMsg}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-zinc-950 font-semibold text-sm"
          >
            <ArrowLeft className="w-4 h-4" /> Ir a agendar
          </Link>
        </div>
      ) : cita ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6">
          <div className="text-center space-y-2">
            <span
              className={`inline-block text-xs uppercase font-bold px-3 py-1 rounded-full border ${
                cita.estado === 'confirmada'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : cita.estado === 'completada'
                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/30'
                  : cita.estado === 'cancelada'
                  ? 'bg-red-500/10 text-red-400 border-red-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              Estado: {cita.estado === 'completada' ? 'Asistió' : cita.estado}
            </span>
            <h1 className="text-2xl font-extrabold">Hola, {cita.cliente_nombre}</h1>
            <p className="text-zinc-400 text-sm">Aquí tienes los detalles de tu reserva</p>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Servicio</span>
              <span className="font-semibold text-white">{cita.servicio}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-500" /> Fecha
              </span>
              <span className="font-semibold capitalize">{formatearFechaHora(cita.fecha_hora).fecha}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-500" /> Hora
              </span>
              <span className="font-bold text-amber-400">{formatearFechaHora(cita.fecha_hora).hora}</span>
            </div>
          </div>

          {cita.estado !== 'cancelada' && cita.estado !== 'completada' && (
            <div className="flex flex-col gap-3">
              {cita.estado !== 'confirmada' && (
                <button
                  disabled={actualizando}
                  onClick={() => actualizarEstado('confirmada')}
                  className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-bold text-sm transition flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" /> Sí, confirmo que asistiré
                </button>
              )}
              <button
                disabled={actualizando}
                onClick={() => actualizarEstado('cancelada')}
                className="w-full py-3 rounded-xl bg-zinc-800 hover:bg-red-950/60 hover:text-red-400 disabled:opacity-50 text-zinc-300 font-medium text-sm transition flex items-center justify-center gap-2"
              >
                <XCircle className="w-4 h-4" /> Cancelar mi cita
              </button>
            </div>
          )}

          <div className="text-center pt-2">
            <Link href="/" className="text-xs text-zinc-400 hover:text-amber-400 transition">
              ← Agendar una nueva cita
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function ConfirmarCitaPage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur">
        <div className="max-w-lg mx-auto px-4 py-4 flex items-center justify-center">
          <div className="flex items-center gap-2">
            <Scissors className="w-5 h-5 text-amber-500" />
            <span className="font-bold text-base tracking-wide">BARBER STUDIO</span>
          </div>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="max-w-lg w-full mx-auto px-4 py-10 flex-1 flex items-center justify-center">
            <p className="text-zinc-400 text-sm">Cargando detalles de tu cita...</p>
          </div>
        }
      >
        <ConfirmarCitaContenido />
      </Suspense>
    </main>
  );
}
