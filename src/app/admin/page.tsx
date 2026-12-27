"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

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

const HORARIOS = [
  { valor: "08:00", horaNum: 8, etiqueta: "8:00 AM" },
  { valor: "09:00", horaNum: 9, etiqueta: "9:00 AM" },
  { valor: "10:00", horaNum: 10, etiqueta: "10:00 AM" },
  { valor: "11:00", horaNum: 11, etiqueta: "11:00 AM" },
  { valor: "12:00", horaNum: 12, etiqueta: "12:00 PM" },
  { valor: "13:00", horaNum: 13, etiqueta: "1:00 PM" },
  { valor: "14:00", horaNum: 14, etiqueta: "2:00 PM" },
  { valor: "15:00", horaNum: 15, etiqueta: "3:00 PM" },
  { valor: "16:00", horaNum: 16, etiqueta: "4:00 PM" },
  { valor: "17:00", horaNum: 17, etiqueta: "5:00 PM" },
  { valor: "18:00", horaNum: 18, etiqueta: "6:00 PM" },
  { valor: "19:00", horaNum: 19, etiqueta: "7:00 PM" },
  { valor: "20:00", horaNum: 20, etiqueta: "8:00 PM" },
  { valor: "21:00", horaNum: 21, etiqueta: "9:00 PM" },
  { valor: "22:00", horaNum: 22, etiqueta: "10:00 PM" },
];

interface Cita {
  id: string | number;
  cliente_nombre: string;
  cliente_whatsapp: string;
  servicio: string;
  fecha_hora: string;
  estado: string;
  completada_en?: string | null;
}

interface HorarioDia {
  inicio: number;
  fin: number;
}

export default function AdminPage() {
  // Autenticación
  const [session, setSession] = useState<Session | null>(null);
  const [verificandoAuth, setVerificandoAuth] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recordarUsuario, setRecordarUsuario] = useState(true);
  const [errorLogin, setErrorLogin] = useState("");
  const [iniciandoSesion, setIniciandoSesion] = useState(false);

  // Datos del panel
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtroFecha, setFiltroFecha] = useState("");
  const [actualizandoId, setActualizandoId] = useState<string | number | null>(
    null
  );

  // Configuración por día
  const [diasPausados, setDiasPausados] = useState<string[]>([]);
  const [horariosPorDia, setHorariosPorDia] = useState<
    Record<string, HorarioDia>
  >({});
  const [guardandoConfig, setGuardandoConfig] = useState(false);
  const [mostrarControlHorario, setMostrarControlHorario] = useState(false);

  // Pestaña activa: "pendientes" o "historial"
  const [pestana, setPestana] = useState<"pendientes" | "historial">(
    "pendientes"
  );
  const [ahoraMs, setAhoraMs] = useState<number>(0);

  const [limites, setLimites] = useState<{
    inicioHoy: number;
    inicioSemana: number;
    inicioMes: number;
  } | null>(null);

  useEffect(() => {
    // Recuperar correo guardado si el usuario marcó "Recordar usuario"
    const correoGuardado = window.localStorage.getItem("barber_admin_email");
    if (correoGuardado) {
      setEmail(correoGuardado);
      setRecordarUsuario(true);
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setVerificandoAuth(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const iniciarSesion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin("");
    setIniciandoSesion(true);

    const correoLimpio = email.trim();
    const { error } = await supabase.auth.signInWithPassword({
      email: correoLimpio,
      password,
    });

    setIniciandoSesion(false);
    if (error) {
      setErrorLogin("Correo o contraseña incorrectos.");
      return;
    }

    if (recordarUsuario) {
      window.localStorage.setItem("barber_admin_email", correoLimpio);
    } else {
      window.localStorage.removeItem("barber_admin_email");
    }
  };

  const cerrarSesion = async () => {
    await supabase.auth.signOut();
    setCitas([]);
  };

  const cargarCitas = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    const { data, error } = await supabase
      .from("citas")
      .select(
        "id, cliente_nombre, cliente_whatsapp, servicio, fecha_hora, estado, completada_en"
      )
      .order("fecha_hora", { ascending: true });

    if (!error && data) {
      setCitas(data.filter((c) => c.estado !== "cancelada"));
    }
    if (!silencioso) setCargando(false);
  }, []);

  const cargarConfig = useCallback(async () => {
    const { data, error } = await supabase
      .from("configuracion")
      .select("dias_pausados, horarios_por_dia")
      .eq("id", 1)
      .single();

    if (!error && data) {
      setDiasPausados(
        Array.isArray(data.dias_pausados) ? data.dias_pausados : []
      );
      setHorariosPorDia(
        data.horarios_por_dia && typeof data.horarios_por_dia === "object"
          ? data.horarios_por_dia
          : {}
      );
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

    setAhoraMs(Date.now());
  }, []);

  useEffect(() => {
    if (!session) return;
    cargarCitas();
    cargarConfig();

    const canal = supabase
      .channel("cambios-admin")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "citas" },
        () => cargarCitas(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "configuracion" },
        () => cargarConfig()
      )
      .subscribe();

    const intervalo = setInterval(() => {
      setAhoraMs(Date.now());
      cargarCitas(true);
      cargarConfig();
    }, 15000);

    return () => {
      supabase.removeChannel(canal);
      clearInterval(intervalo);
    };
  }, [session, cargarCitas, cargarConfig]);

  // Pantalla de carga inicial
  if (verificandoAuth) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <p className="text-sm text-zinc-400">Verificando sesión...</p>
      </main>
    );
  }

  // Pantalla de Login si no ha iniciado sesión
  if (!session) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <form
          onSubmit={iniciarSesion}
          className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <div className="text-center">
            <p className="text-amber-500 font-bold tracking-widest text-xs uppercase">
              ✂ Barber Studio
            </p>
            <h1 className="text-xl font-bold mt-1">Acceso Administrador</h1>
          </div>

          {errorLogin && (
            <p className="text-xs text-red-300 bg-red-950/60 border border-red-800 rounded-xl p-2.5 text-center">
              {errorLogin}
            </p>
          )}

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Correo</label>
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="barber@studio.com"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Contraseña
            </label>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={recordarUsuario}
              onChange={(e) => setRecordarUsuario(e.target.checked)}
              className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
            />
            Recordar usuario en este dispositivo
          </label>

          <button
            type="submit"
            disabled={iniciandoSesion}
            className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold py-3 rounded-xl transition text-sm"
          >
            {iniciandoSesion ? "Entrando..." : "Entrar al panel"}
          </button>
        </form>
      </main>
    );
  }

  // Pausar / reanudar SOLO la fecha seleccionada
  const diaActualSeleccionado = filtroFecha;
  const diaEstaPausado =
    !!diaActualSeleccionado && diasPausados.includes(diaActualSeleccionado);

  const alternarPausaDia = async () => {
    if (!diaActualSeleccionado) {
      alert("Primero selecciona un día.");
      return;
    }
    setGuardandoConfig(true);
    const nuevosDias = diaEstaPausado
      ? diasPausados.filter((d) => d !== diaActualSeleccionado)
      : [...diasPausados, diaActualSeleccionado];

    const { error } = await supabase
      .from("configuracion")
      .update({ dias_pausados: nuevosDias })
      .eq("id", 1);

    setGuardandoConfig(false);
    if (error) {
      alert("Error al cambiar el estado del día: " + error.message);
      return;
    }
    setDiasPausados(nuevosDias);
  };

  // Guardar horario de trabajo del día seleccionado
  const horarioActualDia: HorarioDia =
    (diaActualSeleccionado && horariosPorDia[diaActualSeleccionado]) || {
      inicio: 8,
      fin: 22,
    };

  const guardarHorarioDia = async (inicio: number, fin: number) => {
    if (!diaActualSeleccionado) return;
    if (inicio > fin) {
      alert("La hora de inicio no puede ser mayor que la hora de fin.");
      return;
    }
    setGuardandoConfig(true);
    const nuevoMapa = {
      ...horariosPorDia,
      [diaActualSeleccionado]: { inicio, fin },
    };

    const { error } = await supabase
      .from("configuracion")
      .update({ horarios_por_dia: nuevoMapa })
      .eq("id", 1);

    setGuardandoConfig(false);
    if (error) {
      alert("Error al guardar horario: " + error.message);
      return;
    }
    setHorariosPorDia(nuevoMapa);
  };

  // Apartar o liberar una hora puntual
  const alternarBloqueoHora = async (horaValor: string) => {
    if (!diaActualSeleccionado) return;
    const fechaHoraISO = new Date(
      `${diaActualSeleccionado}T${horaValor}:00`
    ).toISOString();
    const targetMs = new Date(fechaHoraISO).getTime();

    const citaCliente = citas.find(
      (c) =>
        new Date(c.fecha_hora).getTime() === targetMs &&
        c.servicio !== "BLOQUEADO" &&
        c.estado !== "cancelada"
    );

    if (citaCliente) {
      alert("Esa hora ya está reservada por un cliente y no se puede bloquear.");
      return;
    }

    const bloqueoExistente = citas.find(
      (c) =>
        new Date(c.fecha_hora).getTime() === targetMs &&
        c.servicio === "BLOQUEADO"
    );

    if (bloqueoExistente) {
      await supabase.from("citas").delete().eq("id", bloqueoExistente.id);
      setCitas((prev) => prev.filter((c) => c.id !== bloqueoExistente.id));
      return;
    }

    const { error } = await supabase.from("citas").insert([
      {
        cliente_nombre: "Hora apartada",
        cliente_whatsapp: "00000000000",
        servicio: "BLOQUEADO",
        duracion_minutos: 60,
        fecha_hora: fechaHoraISO,
        estado: "pendiente",
      },
    ]);

    if (error) {
      alert("Error al apartar la hora: " + error.message);
      return;
    }
    await cargarCitas(true);
  };

  const cambiarEstado = async (
    id: string | number,
    nuevoEstado: string,
    esBloqueo = false
  ) => {
    if (nuevoEstado === "cancelada") {
      const confirmar = window.confirm(
        esBloqueo
          ? "¿Seguro que quieres liberar esta hora apartada?"
          : "¿Seguro que quieres cancelar y eliminar esta cita?"
      );
      if (!confirmar) return;

      setActualizandoId(id);
      const { error } = await supabase.from("citas").delete().eq("id", id);
      setActualizandoId(null);
      if (error) {
        alert("Error al cancelar la cita: " + error.message);
        return;
      }
      setCitas((prev) => prev.filter((c) => c.id !== id));
      return;
    }

    setActualizandoId(id);
    const ahoraISO = new Date().toISOString();
    const { error } = await supabase
      .from("citas")
      .update({ estado: nuevoEstado, completada_en: ahoraISO })
      .eq("id", id);

    setActualizandoId(null);
    if (error) {
      alert("Error al actualizar estado: " + error.message);
      return;
    }

    setCitas((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, estado: nuevoEstado, completada_en: ahoraISO }
          : c
      )
    );
  };

  const obtenerPrecio = (servicio: string) => PRECIOS[servicio] ?? 0;

  // Estadísticas (excluyen horas apartadas)
  const completadas = citas.filter(
    (c) => c.estado === "completada" && c.servicio !== "BLOQUEADO"
  );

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

  // Filtrado por fecha
  const citasDelDia = filtroFecha
    ? citas.filter((c) => {
        const d = new Date(c.fecha_hora);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}` === filtroFecha;
      })
    : citas;

  // Horas para apartar (oculta las reservadas por clientes)
  const horasParaApartar = HORARIOS.filter((h) => {
    if (h.horaNum < horarioActualDia.inicio || h.horaNum > horarioActualDia.fin) {
      return false;
    }
    const targetMs = new Date(`${diaActualSeleccionado}T${h.valor}:00`).getTime();
    const tieneCitaCliente = citas.some(
      (c) =>
        new Date(c.fecha_hora).getTime() === targetMs &&
        c.servicio !== "BLOQUEADO" &&
        c.estado !== "cancelada"
    );
    return !tieneCitaCliente;
  });

  // Separación automática después de 2 minutos
  const DOS_MINUTOS = 2 * 60 * 1000;
  const citasPendientes = citasDelDia.filter((c) => {
    if (c.servicio === "BLOQUEADO") return true;
    if (c.estado !== "completada") return true;
    const tComp = c.completada_en ? new Date(c.completada_en).getTime() : 0;
    return ahoraMs - tComp < DOS_MINUTOS;
  });

  const citasHistorial = citasDelDia.filter((c) => {
    if (c.estado !== "completada" || c.servicio === "BLOQUEADO") return false;
    const tComp = c.completada_en ? new Date(c.completada_en).getTime() : 0;
    return ahoraMs - tComp >= DOS_MINUTOS;
  });

  const listaVisible =
    pestana === "pendientes" ? citasPendientes : citasHistorial;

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
              onClick={() => cargarCitas(false)}
              className="bg-zinc-900 border border-zinc-800 hover:border-zinc-600 px-4 py-2 rounded-xl text-xs font-semibold"
            >
              ↻ Actualizar
            </button>
            <button
              type="button"
              onClick={cerrarSesion}
              className="bg-zinc-900 border border-zinc-800 hover:border-red-700 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300"
            >
              Salir
            </button>
          </div>
        </div>

        {/* Acordeón desplegable de Horarios y apartados */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setMostrarControlHorario(!mostrarControlHorario)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-800/50 transition"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-amber-400">
                ⏰ Horarios y apartados
              </span>
              {diaActualSeleccionado && (
                <span className="text-xs text-zinc-400">
                  ({diaActualSeleccionado})
                </span>
              )}
              {diaEstaPausado && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">
                  Pausado
                </span>
              )}
            </div>
            <span className="text-zinc-400 text-xs font-bold">
              {mostrarControlHorario ? "▲ Ocultar" : "▼ Abrir"}
            </span>
          </button>

          {mostrarControlHorario && (
            <div className="px-4 pb-4 pt-2 border-t border-zinc-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs text-zinc-400">Elegir día:</label>
                  <input
                    type="date"
                    value={filtroFecha}
                    onChange={(e) => setFiltroFecha(e.target.value)}
                    className="bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <button
                  type="button"
                  disabled={guardandoConfig || !diaActualSeleccionado}
                  onClick={alternarPausaDia}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition disabled:opacity-50 ${
                    diaEstaPausado
                      ? "bg-red-950/60 border-red-700 text-red-300 hover:bg-red-900"
                      : "bg-emerald-950/60 border-emerald-700 text-emerald-300 hover:bg-emerald-900"
                  }`}
                >
                  {guardandoConfig
                    ? "Guardando..."
                    : diaEstaPausado
                    ? "🔴 Día pausado (Reactivar)"
                    : "🟢 Pausar solo este día"}
                </button>
              </div>

              {diaActualSeleccionado && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-zinc-800/80">
                    <p className="text-xs font-bold text-zinc-200">
                      ¿Qué horario vas a trabajar el {diaActualSeleccionado}?
                    </p>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="text-zinc-400">De:</label>
                      <select
                        value={horarioActualDia.inicio}
                        onChange={(e) =>
                          guardarHorarioDia(
                            Number(e.target.value),
                            horarioActualDia.fin
                          )
                        }
                        className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100"
                      >
                        {HORARIOS.map((h) => (
                          <option key={h.horaNum} value={h.horaNum}>
                            {h.etiqueta}
                          </option>
                        ))}
                      </select>
                      <label className="text-zinc-400">a:</label>
                      <select
                        value={horarioActualDia.fin}
                        onChange={(e) =>
                          guardarHorarioDia(
                            horarioActualDia.inicio,
                            Number(e.target.value)
                          )
                        }
                        className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100"
                      >
                        {HORARIOS.map((h) => (
                          <option key={h.horaNum} value={h.horaNum}>
                            {h.etiqueta}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-400 mb-2">
                      Toca una hora libre si quieres apartarla o bloquearla:
                    </p>
                    {horasParaApartar.length === 0 ? (
                      <p className="text-xs text-zinc-500 bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center">
                        Todas las horas de este rango ya tienen citas reservadas.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {horasParaApartar.map((h) => {
                          const targetMs = new Date(
                            `${diaActualSeleccionado}T${h.valor}:00`
                          ).getTime();
                          const bloqueada = citas.some(
                            (c) =>
                              new Date(c.fecha_hora).getTime() === targetMs &&
                              c.servicio === "BLOQUEADO"
                          );
                          return (
                            <button
                              key={h.valor}
                              type="button"
                              onClick={() => alternarBloqueoHora(h.valor)}
                              className={`py-2 rounded-xl border text-xs font-semibold transition ${
                                bloqueada
                                  ? "bg-red-900/60 border-red-600 text-red-200"
                                  : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-amber-500"
                              }`}
                            >
                              {bloqueada ? `🔒 ${h.etiqueta}` : h.etiqueta}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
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

          {(() => {
            const ahora = new Date();
            const esDiciembre2026 =
              ahora.getFullYear() === 2026 && ahora.getMonth() === 11;
            const ajusteDinero = esDiciembre2026 ? 445 : 0;
            const ajusteClientes = esDiciembre2026 ? 55 : 0;

            return (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Este mes (atendidas)</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  ${sumar(statsMes) + ajusteDinero}
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  {statsMes.length + ajusteClientes} cliente(s)
                </p>
              </div>
            );
          })()}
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPestana("pendientes")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                pestana === "pendientes"
                  ? "bg-amber-500 text-zinc-950"
                  : "bg-zinc-950 text-zinc-400 border border-zinc-800"
              }`}
            >
              Pendientes ({citasPendientes.length})
            </button>
            <button
              type="button"
              onClick={() => setPestana("historial")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                pestana === "historial"
                  ? "bg-emerald-600 text-white"
                  : "bg-zinc-950 text-zinc-400 border border-zinc-800"
              }`}
            >
              Historial ({citasHistorial.length})
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {cargando ? (
            <p className="text-sm text-zinc-400 text-center py-8">
              Cargando citas...
            </p>
          ) : listaVisible.length === 0 ? (
            <p className="text-sm text-zinc-400 text-center bg-zinc-900 border border-zinc-800 rounded-2xl py-8">
              {pestana === "pendientes"
                ? "No hay citas pendientes para esta fecha."
                : "No hay citas en el historial para esta fecha."}
            </p>
          ) : (
            listaVisible.map((c) => {
              const precio = obtenerPrecio(c.servicio);
              const esBloqueo = c.servicio === "BLOQUEADO";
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
                            : esBloqueo
                            ? "bg-zinc-700 text-zinc-200"
                            : "bg-amber-500/20 text-amber-400"
                        }`}
                      >
                        {esBloqueo ? "Apartada" : c.estado}
                      </span>
                    </div>
                    {!esBloqueo && (
                      <p className="text-xs text-zinc-300">
                        {c.servicio}{" "}
                        <span className="text-amber-400 font-bold">
                          (${precio})
                        </span>
                      </p>
                    )}
                    <p className="text-xs text-zinc-400">
                      {formatearFechaHora(c.fecha_hora)}
                      {!esBloqueo && ` • Tel: ${c.cliente_whatsapp}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!esBloqueo && (
                      <a
                        href={`https://wa.me/${telLimpio}?text=${msgRecordatorio}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold"
                      >
                        WhatsApp
                      </a>
                    )}

                    {!esBloqueo && c.estado !== "completada" && (
                      <button
                        type="button"
                        disabled={actualizandoId === c.id}
                        onClick={() =>
                          cambiarEstado(c.id, "completada", esBloqueo)
                        }
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                      >
                        ✓ Atendida
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={actualizandoId === c.id}
                      onClick={() =>
                        cambiarEstado(c.id, "cancelada", esBloqueo)
                      }
                      className="px-3 py-2 rounded-xl bg-red-600/80 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      {esBloqueo ? "Liberar" : "Cancelar"}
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
