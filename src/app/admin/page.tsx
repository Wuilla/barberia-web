"use client";

import { useEffect, useState, useMemo } from "react";
import { createClient } from "@supabase/supabase-js";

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

export default function AdminPage() {
  const [citas, setCitas] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroMes, setFiltroMes] = useState("");

  const cargarCitas = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("citas")
      .select("*")
      .order("fecha_hora", { ascending: true });

    if (!error && data) {
      setCitas(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    const hoy = new Date();
    setFiltroMes(
      `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`
    );
    cargarCitas();
  }, []);

  const citasDelMes = useMemo(() => {
    if (!filtroMes) return [];
    return citas.filter((c) => {
      const d = new Date(c.fecha_hora);
      const mesCita = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        "0"
      )}`;
      return mesCita === filtroMes;
    });
  }, [citas, filtroMes]);

  const totalIngresosMes = useMemo(() => {
    return citasDelMes
      .filter((c) => c.estado !== "cancelada")
      .reduce((acc, c) => acc + Number(c.precio || 0), 0);
  }, [citasDelMes]);

  const abrirWhatsAppRecordatorio = (cita: Cita) => {
    const fechaObj = new Date(cita.fecha_hora);
    const fechaTexto = fechaObj.toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const horaTexto = fechaObj.toLocaleTimeString("es-VE", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    const baseUrl =
      process.env.NEXT_PUBLIC_URL || "https://barberia-web-sage.vercel.app";
    const linkConfirmar = `${baseUrl}/confirmar/${cita.id}`;

    const mensaje = `Hola ${cita.cliente_nombre}! Te recordamos tu cita en Barber Studio:\n• Servicio: ${cita.servicio}\n• Fecha: ${fechaTexto}\n• Hora: ${horaTexto}\n\nRevisa o confirma tu cita aquí:\n${linkConfirmar}`;

    const url = `https://wa.me/${cita.cliente_whatsapp}?text=${encodeURIComponent(
      mensaje
    )}`;

    // Reutiliza siempre la misma pestaña de WhatsApp
    window.open(url, "whatsapp_tab");
  };

  const eliminarCita = async (id: string) => {
    if (!window.confirm("¿Eliminar esta cita?")) return;
    const { error } = await supabase.from("citas").delete().eq("id", id);
    if (!error) {
      setCitas((prev) => prev.filter((c) => c.id !== id));
    } else {
      alert("Error al eliminar: " + error.message);
    }
  };

  const resetearAgenda = async () => {
    const confirmar = window.confirm(
      "¿Seguro que deseas eliminar TODAS las citas y dejar la agenda como nueva (0 citas)? Esta acción no se puede deshacer."
    );
    if (!confirmar) return;

    const { error } = await supabase
      .from("citas")
      .delete()
      .not("id", "is", null);

    if (!error) {
      setCitas([]);
      alert("Agenda reiniciada a cero.");
    } else {
      alert("Error al reiniciar: " + error.message);
    }
  };

  const formatearFechaHora = (iso: string) => {
    const d = new Date(iso);
    return {
      fecha: d.toLocaleDateString("es-VE", { day: "2-digit", month: "2-digit" }),
      hora: d.toLocaleTimeString("es-VE", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }),
    };
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-amber-500">
              ✂ Panel de Barbero
            </h1>
            <p className="text-xs text-zinc-400">
              Gestión de citas e ingresos
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={cargarCitas}
              className="bg-zinc-800 hover:bg-zinc-700 text-sm px-3 py-2 rounded-lg font-medium"
            >
              Actualizar
            </button>
            <button
              onClick={resetearAgenda}
              className="bg-red-600 hover:bg-red-500 text-white text-sm px-3 py-2 rounded-lg font-bold"
            >
              Reset (0 citas)
            </button>
          </div>
        </div>
      </header>

      <section className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <label className="text-xs text-zinc-400 block mb-1">
              Filtrar por mes
            </label>
            <input
              type="month"
              value={filtroMes}
              onChange={(e) => setFiltroMes(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100"
            />
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-xs text-zinc-400">Cortes del mes</p>
            <p className="text-2xl font-bold mt-1">{citasDelMes.length}</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-xs text-zinc-400">Ingresos estimados (mes)</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              ${totalIngresosMes}
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-zinc-400 text-center py-10">Cargando citas...</p>
        ) : citasDelMes.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 text-center text-zinc-400">
            No hay citas registradas para este mes.
          </div>
        ) : (
          <div className="space-y-3">
            {citasDelMes.map((cita) => {
              const { fecha, hora } = formatearFechaHora(cita.fecha_hora);
              return (
                <div
                  key={cita.id}
                  className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-base">
                        {cita.cliente_nombre}
                      </h2>
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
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
                    <p className="text-sm text-zinc-400 mt-1">
                      {cita.servicio} (${cita.precio}) · {fecha} a las {hora}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      WhatsApp: {cita.cliente_whatsapp}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => abrirWhatsAppRecordatorio(cita)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-2 rounded-lg"
                    >
                      Recordatorio
                    </button>
                    <button
                      onClick={() => eliminarCita(cita.id)}
                      className="bg-zinc-800 hover:bg-red-600 text-zinc-200 text-xs font-bold px-3 py-2 rounded-lg"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
