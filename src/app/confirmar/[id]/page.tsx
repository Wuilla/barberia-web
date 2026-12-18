"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Cita {
  id: string;
  cliente_nombre: string;
  cliente_whatsapp: string;
  servicio: string;
  precio: number;
  fecha_hora: string;
  estado: string;
}

function ConfirmarCitaContenido() {
  const params = useParams();
  const id = params?.id as string;

  const [cita, setCita] = useState<Cita | null>(null);
  const [loading, setLoading] = useState(true);
  const [actualizando, setActualizando] = useState(false);

  useEffect(() => {
    if (!id) return;
    const cargarCita = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("citas")
        .select("*")
        .eq("id", id)
        .single();

      if (!error && data) {
        setCita(data);
      }
      setLoading(false);
    };
    cargarCita();
  }, [id]);

  const cambiarEstado = async (nuevoEstado: "confirmada" | "cancelada") => {
    if (!cita) return;
    setActualizando(true);
    const { error } = await supabase
      .from("citas")
      .update({ estado: nuevoEstado })
      .eq("id", cita.id);

    if (!error) {
      setCita({ ...cita, estado: nuevoEstado });
    } else {
      alert("Error al actualizar el estado: " + error.message);
    }
    setActualizando(false);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <p className="text-zinc-400 animate-pulse">Cargando tu cita...</p>
      </main>
    );
  }

  if (!cita) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold mb-2">Cita no encontrada</h1>
        <p className="text-zinc-400 mb-6">
          Es posible que esta cita haya sido eliminada o el enlace sea incorrecto.
        </p>
        <Link
          href="/"
          className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold px-6 py-3 rounded-lg"
        >
          Agendar una nueva cita
        </Link>
      </main>
    );
  }

  const fechaObj = new Date(cita.fecha_hora);
  const fechaTexto = fechaObj.toLocaleDateString("es-VE", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const horaTexto = fechaObj.toLocaleTimeString("es-VE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl">
        <div className="text-center mb-6">
          <p className="text-amber-500 font-bold tracking-widest text-sm uppercase">
            ✂ Barber Studio
          </p>
          <h1 className="text-2xl font-bold mt-1">Estado de tu cita</h1>
        </div>

        <div className="space-y-3 bg-zinc-950/60 border border-zinc-800 rounded-xl p-4 mb-6 text-sm">
          <div className="flex justify-between">
            <span className="text-zinc-400">Cliente:</span>
            <span className="font-semibold">{cita.cliente_nombre}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Servicio:</span>
            <span className="font-semibold">{cita.servicio}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Precio:</span>
            <span className="font-semibold text-amber-400">${cita.precio}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Fecha:</span>
            <span className="font-semibold capitalize">{fechaTexto}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Hora:</span>
            <span className="font-semibold">{horaTexto}</span>
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-zinc-800">
            <span className="text-zinc-400">Estado:</span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                cita.estado === "confirmada"
                  ? "bg-emerald-500/20 text-emerald-400"
                  : cita.estado === "cancelada"
                  ? "bg-red-500/20 text-red-400"
                  : "bg-amber-500/20 text-amber-400"
              }`}
            >
              {cita.estado || "pendiente"}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {cita.estado !== "confirmada" && (
            <button
              onClick={() => cambiarEstado("confirmada")}
              disabled={actualizando}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition"
            >
              {actualizando ? "Guardando..." : "Confirmar asistencia"}
            </button>
          )}

          {cita.estado !== "cancelada" && (
            <button
              onClick={() => cambiarEstado("cancelada")}
              disabled={actualizando}
              className="w-full bg-zinc-800 hover:bg-red-600/80 disabled:opacity-50 text-zinc-200 font-bold py-3 rounded-xl transition"
            >
              Cancelar cita
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ConfirmarCitaPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
          <p className="text-zinc-400 animate-pulse">Cargando tu cita...</p>
        </main>
      }
    >
      <ConfirmarCitaContenido />
    </Suspense>
  );
}
