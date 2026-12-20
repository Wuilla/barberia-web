"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const PRECIOS: Record<string, number> = {
  Corte: 8,
  "Perfilado de Barba": 5,
  Barba: 5,
  "Corte + Perfilado de Barba": 13,
  "Corte + Barba": 13,
};

interface Cita {
  id: string | number;
  cliente_nombre: string;
  cliente_whatsapp: string;
  servicio: string;
  fecha_hora: string;
  estado: string;
}

export default function AdminPage() {
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtroFecha, setFiltroFecha] = useState("");
  const [actualizandoId, setActualizandoId] = useState<string | number | null>(
    null
  );
  const [reseteando, setReseteando] = useState(false);
  const [citasAbiertas, setCitasAbiertas] = useState(true);
  const [cambiandoAgenda, setCambiandoAgenda] = useState(false);
  const [limites, setLimites] = useState<{
    inicioHoy: number;
    inicioSemana: number;
    inicioMes: number;
  } | null>(null);

  const cargarCitas = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    const { data, error } = await supabase
      .from("citas")
      .select("id, cliente_nombre, cliente_whatsapp, servicio, fecha_hora, estado")
      .order("fecha_hora", { ascending: true });

    if (!error && data) {
      // Limpieza automática: si hay citas canceladas en la base de datos, se borran solas
      const canceladasIds = data
        .filter((c) => c.estado === "cancelada")
        .map((c) => c.id);

      if (canceladasIds.length > 0) {
        await supabase.from("citas").delete().in("id", canceladasIds);
      }

      setCitas(data.filter((c) => c.estado !== "cancelada"));
    }
    if (!silencioso) setCargando(false);
  }, []);

  const cargarEstadoAgenda = useCallback(async () => {
    const { data, error } = await supabase
      .from("configuracion")
      .select("citas_abiertas")
      .eq("id", 1)
      .single();

    if (!error && data) {
      setCitasAbiertas(Boolean(data.citas_abiertas));
    }
  }, []);

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    setFiltroFecha(`${yyyy}-${mm}-${dd}`);

    const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const inicioSemana = new Date(inicioHoy);
    inicioSemana.setDate(inicioHoy.getDate() - inicioHoy.getDay());
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

    setLimites({
      inicioHoy: inicioHoy.getTime(),
      inicioSemana: inicioSemana.getTime(),
      inicioMes: inicioMes.getTime(),
    });

    cargarCitas();
    cargarEstadoAgenda();
  }, [cargarCitas, cargarEstadoAgenda]);

  useEffect(() => {
    const canal = supabase
      .channel("cambios-admin")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "citas" },
        () => {
          cargarCitas(true);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "configuracion" },
        () => {
          cargarEstadoAgenda();
        }
      )
      .subscribe();

    const intervalo = setInterval(() => {
      cargarCitas(true);
      cargarEstadoAgenda();
    }, 15000);

    return () => {
      supabase.removeChannel(canal);
      clearInterval(intervalo);
    };
  }, [cargarCitas, cargarEstadoAgenda]);

  const alternarAgenda = async () => {
    setCambiandoAgenda(true);
    const nuevoEstado = !citasAbiertas;
    const { error } = await supabase
      .from("configuracion")
      .update({ citas_abiertas: nuevoEstado })
      .eq("id", 1);

    setCambiandoAgenda(false);

    if (error) {
      alert("Error al cambiar el estado de la agenda: " + error.message);
      return;
    }

    setCitasAbiertas(nuevoEstado);
  };

  const cambiarEstado = async (id: string | number, nuevoEstado: string) => {
    setActualizandoId(id);

    // Si se cancela, se elimina automáticamente de Supabase y del panel
    if (nuevoEstado === "cancelada") {
      const { error } = await supabase.from("citas").delete().eq("id", id);
      setActualizandoId(null);

      if (error) {
        alert("Error al cancelar la cita: " + error.message);
        return;
      }

      setCitas((prev) => prev.filter((c) => c.id !== id));
      return;
    }

    const { error } = await supabase
      .from("citas")
      .update({ estado: nuevoEstado })
      .eq("id", id);

    setActualizandoId(null);

    if (error) {
      alert("Error al actualizar estado: " + error.message);
      return;
    }

    setCitas((prev) =>
      prev.map((c) => (c.id === id ? { ...c, estado: nuevoEstado } : c))
    );
  };

  const resetearCitas = async () => {
    const confirmar = window.confirm(
      "¿Seguro que quieres borrar TODAS las citas y dejar la app en cero? Esto no se puede deshacer."
    );
    if (!confirmar) return;

    setReseteando(true);
    const ids = citas.map((c) => c.id);
    const { error } = await supabase.from("citas").delete().in("id", ids);
    setReseteando(false);

    if (error) {
      alert("Error al resetear: " + error.message);
      return;
    }

    setCitas([]);
    alert("Listo: todas las citas fueron eliminadas.");
  };

  const obtenerPrecio = (servicio: string) => PRECIOS[servicio] ?? 0;

  const completadas = citas.filter((c) => c.estado === "completada");

  const statsHoy = limites
    ? completadas.filter(
        (c) => new Date(c.fecha_hora).getTime() >= limites.inicioHoy
      )
    : [];
  const statsSemana = limites
    ? completadas.filter(
        (c) => new Date(c.fecha_hora).getTime() >= limites.inicioSemana
      )
    : [];
  const statsMes = limites
    ? completadas.filter(
        (c) => new Date(c.fecha_hora).getTime() >= limites.inicioMes
      )
    : [];

  const sumar = (lista: Cita[]) =>
    lista.reduce((acc, c) => acc + obtenerPrecio(c.servicio), 0);

  const citasFiltradas = filtroFecha
    ? citas.filter((c) => {
        const d = new Date(c.fecha_hora);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}` === filtroFecha;
      })
    : citas;

  const formatearFechaHora = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString("es-VE", {
      day: "2-digit",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-amber-500 font-bold tracking-widest text-xs uppercase">
              ✂ Panel de Administración
            </p>
            <h1 className="text-2xl font-bold mt-1">
              Control de Citas y Ganancias
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={cambiandoAgenda}
              onClick={alternarAgenda}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition disabled:opacity-50 ${
                citasAbiertas
                  ? "bg-emerald-950/60 border-emerald-700 text-emerald-300 hover:bg-emerald-900"
                  : "bg-red-950/60 border-red-700 text-red-300 hover:bg-red-900"
              }`}
            >
              {cambiandoAgenda
                ? "Cambiando..."
                : citasAbiertas
                ? "🟢 Recibiendo citas (Pausar)"
                : "🔴 Citas pausadas (Reanudar)"}
            </button>
            <button
              type="button"
              onClick={() => cargarCitas(false)}
              className="bg-zinc-900 border border-zinc-800 hover:border-zinc-600 px-4 py-2 rounded-xl text-xs font-semibold"
            >
              ↻ Actualizar
            </button>
            <button
              type="button"
              disabled={reseteando || citas.length === 0}
              onClick={resetearCitas}
              className="bg-red-950/60 border border-red-800 hover:bg-red-900 disabled:opacity-50 px-4 py-2 rounded-xl text-xs font-semibold text-red-300"
            >
              {reseteando ? "Borrando..." : "🗑 Resetear"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <p className="text-xs text-zinc-400">Hoy (atendidas)</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">
              ${sumar(statsHoy)}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {statsHoy.length} cliente(s)
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <p className="text-xs text-zinc-400">Esta semana (atendidas)</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">
              ${sumar(statsSemana)}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {statsSemana.length} cliente(s)
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <p className="text-xs text-zinc-400">Este mes (atendidas)</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">
              ${sumar(statsMes)}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {statsMes.length} cliente(s)
            </p>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-zinc-400">Filtrar por día:</label>
            <input
              type="date"
              value={filtroFecha}
              onChange={(e) => setFiltroFecha(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          {filtroFecha && (
            <button
              type="button"
              onClick={() => setFiltroFecha("")}
              className="text-xs text-amber-400 hover:underline"
            >
              Ver todas las fechas
            </button>
          )}
        </div>

        <div className="space-y-3">
          {cargando ? (
            <p className="text-sm text-zinc-400 text-center py-8">
              Cargando citas...
            </p>
          ) : citasFiltradas.length === 0 ? (
            <p className="text-sm text-zinc-400 text-center bg-zinc-900 border border-zinc-800 rounded-2xl py-8">
              No hay citas para esta fecha.
            </p>
          ) : (
            citasFiltradas.map((c) => {
              const precio = obtenerPrecio(c.servicio);
              let telLimpio = c.cliente_whatsapp.replace(/\D/g, "");
              if (telLimpio.startsWith("0")) {
                telLimpio = "58" + telLimpio.slice(1);
              } else if (telLimpio.length === 10 && !telLimpio.startsWith("58")) {
                telLimpio = "58" + telLimpio;
              }
              const msgRecordatorio = encodeURIComponent(
                `Hola ${c.cliente_nombre}! Te recuerdo tu cita en Barber Studio (${formatearFechaHora(
                  c.fecha_hora
                )}) para ${c.servicio}.`
              );

              return (
                <div
                  key={c.id}
                  className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm">
                        {c.cliente_nombre}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          c.estado === "completada"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-amber-500/20 text-amber-400"
                        }`}
                      >
                        {c.estado}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300">
                      {c.servicio}{" "}
                      <span className="text-amber-400 font-bold">
                        (${precio})
                      </span>
                    </p>
                    <p className="text-xs text-zinc-400">
                      {formatearFechaHora(c.fecha_hora)} • Tel:{" "}
                      {c.cliente_whatsapp}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://wa.me/${telLimpio}?text=${msgRecordatorio}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold"
                    >
                      WhatsApp
                    </a>

                    {c.estado !== "completada" && (
                      <button
                        type="button"
                        disabled={actualizandoId === c.id}
                        onClick={() => cambiarEstado(c.id, "completada")}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                      >
                        ✓ Atendida
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={actualizandoId === c.id}
                      onClick={() => cambiarEstado(c.id, "cancelada")}
                      className="px-3 py-2 rounded-xl bg-red-600/80 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}
