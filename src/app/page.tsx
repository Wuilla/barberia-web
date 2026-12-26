"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const SERVICIOS = [
  { nombre: "Corte", duracion: "1 hora", precio: 8 },
  { nombre: "Perfilado de Barba", duracion: "1 hora", precio: 5 },
  { nombre: "Corte + Perfilado de Barba", duracion: "1 hora", precio: 13 },
];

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

const DIAS_SEMANA = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
const MESES = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

const BARBERO_WHATSAPP =
  process.env.NEXT_PUBLIC_BARBERO_WHATSAPP || "584247745173";

interface DiaOpcion {
  fechaISO: string;
  etiquetaTop: string;
  numeroDia: string;
  mes: string;
}

interface HorarioDia {
  inicio: number;
  fin: number;
}

export default function HomePage() {
  const [servicioIdx, setServicioIdx] = useState(0);
  const [dias, setDias] = useState<DiaOpcion[]>([]);
  const [hoyISO, setHoyISO] = useState("");
  const [horaActual, setHoraActual] = useState<number>(0);
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [horasOcupadas, setHorasOcupadas] = useState<string[]>([]);
  const [cargandoHoras, setCargandoHoras] = useState(false);

  const [diasPausados, setDiasPausados] = useState<string[]>([]);
  const [horariosPorDia, setHorariosPorDia] = useState<
    Record<string, HorarioDia>
  >({});

  const [nombre, setNombre] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [guardando, setGuardando] = useState(false);

  const carruselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ahora = new Date();
    const lista: DiaOpcion[] = [];

    for (let i = 0; i < 365; i++) {
      const d = new Date(ahora);
      d.setDate(ahora.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const etiquetaTop =
        i === 0 ? "HOY" : i === 1 ? "MAÑANA" : DIAS_SEMANA[d.getDay()];

      lista.push({
        fechaISO: `${yyyy}-${mm}-${dd}`,
        etiquetaTop,
        numeroDia: String(d.getDate()),
        mes: MESES[d.getMonth()],
      });
    }

    const hoy = lista[0].fechaISO;
    setDias(lista);
    setHoyISO(hoy);
    setHoraActual(ahora.getHours());
    setFecha(hoy);
  }, []);

  const cargarConfig = useCallback(async () => {
    const { data, error } = await supabase
      .from("configuracion")
      .select("dias_pausados, horarios_por_dia")
      .eq("id", 1)
      .single();

    if (!error && data) {
      setDiasPausados(Array.isArray(data.dias_pausados) ? data.dias_pausados : []);
      setHorariosPorDia(
        data.horarios_por_dia && typeof data.horarios_por_dia === "object"
          ? data.horarios_por_dia
          : {}
      );
    }
  }, []);

  const cargarHorasOcupadas = useCallback(
    async (fechaSeleccionada: string, silencioso = false) => {
      if (!fechaSeleccionada) return;
      if (!silencioso) setCargandoHoras(true);

      const inicioDia = new Date(`${fechaSeleccionada}T00:00:00`).toISOString();
      const finDia = new Date(`${fechaSeleccionada}T23:59:59`).toISOString();

      const { data, error } = await supabase
        .from("citas")
        .select("fecha_hora, estado")
        .gte("fecha_hora", inicioDia)
        .lte("fecha_hora", finDia);

      if (!error && data) {
        const ocupadas = data
          .filter((c) => c.estado !== "cancelada")
          .map((c) => {
            const d = new Date(c.fecha_hora);
            const hh = String(d.getHours()).padStart(2, "0");
            return `${hh}:00`;
          });
        setHorasOcupadas(ocupadas);
      }

      if (!silencioso) setCargandoHoras(false);
    },
    []
  );

  useEffect(() => {
    cargarConfig();
    if (fecha) cargarHorasOcupadas(fecha);
  }, [fecha, cargarHorasOcupadas, cargarConfig]);

  useEffect(() => {
    const canal = supabase
      .channel("cambios-barberia")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "citas" },
        () => {
          if (fecha) cargarHorasOcupadas(fecha, true);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "configuracion" },
        () => cargarConfig()
      )
      .subscribe();

    const intervalo = setInterval(() => {
      setHoraActual(new Date().getHours());
      cargarConfig();
      if (fecha) cargarHorasOcupadas(fecha, true);
    }, 15000);

    return () => {
      supabase.removeChannel(canal);
      clearInterval(intervalo);
    };
  }, [fecha, cargarHorasOcupadas, cargarConfig]);

  const diaPausado = !!fecha && diasPausados.includes(fecha);
  const rangoDia: HorarioDia =
    (fecha && horariosPorDia[fecha]) || { inicio: 8, fin: 22 };

  const horariosDisponibles = diaPausado
    ? []
    : HORARIOS.filter((h) => {
        const dentroRango =
          h.horaNum >= rangoDia.inicio && h.horaNum <= rangoDia.fin;
        const yaPaso = fecha === hoyISO && h.horaNum <= horaActual;
        const estaOcupada = horasOcupadas.includes(h.valor);
        return dentroRango && !yaPaso && !estaOcupada;
      });

  useEffect(() => {
    if (horariosDisponibles.length === 0) {
      setHora("");
    } else if (!horariosDisponibles.some((h) => h.valor === hora)) {
      setHora(horariosDisponibles[0].valor);
    }
  }, [horariosDisponibles, hora]);

  const moverCarrusel = (direccion: "izq" | "der") => {
    if (!carruselRef.current) return;
    const cantidad = direccion === "der" ? 280 : -280;
    carruselRef.current.scrollBy({ left: cantidad, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (diaPausado) {
      alert("El barbero pausó la agenda para este día. Elige otra fecha.");
      return;
    }

    if (!nombre.trim() || !whatsapp.trim() || !fecha || !hora) {
      alert("Por favor completa todos los campos y elige una hora disponible.");
      return;
    }

    const soloNumeros = whatsapp.replace(/\D/g, "");
    if (soloNumeros.length !== 11 || !soloNumeros.startsWith("0")) {
      alert(
        "Por favor ingresa tu número de WhatsApp completo de 11 dígitos (ej. 04121234567)."
      );
      return;
    }

    setGuardando(true);

    const fechaHoraISO = new Date(`${fecha}T${hora}:00`).toISOString();
    const { data: existentes } = await supabase
      .from("citas")
      .select("id, estado")
      .eq("fecha_hora", fechaHoraISO);

    const yaOcupada = (existentes || []).some((c) => c.estado !== "cancelada");
    if (yaOcupada) {
      setGuardando(false);
      await cargarHorasOcupadas(fecha, true);
      alert(
        "¡Esa hora se acaba de ocupar hace un momento! Por favor elige otra hora disponible."
      );
      return;
    }

    const servicioSeleccionado = SERVICIOS[servicioIdx];

    const { error } = await supabase.from("citas").insert([
      {
        cliente_nombre: nombre.trim(),
        cliente_whatsapp: soloNumeros,
        servicio: servicioSeleccionado.nombre,
        duracion_minutos: 60,
        fecha_hora: fechaHoraISO,
        estado: "pendiente",
      },
    ]);

    setGuardando(false);

    if (error) {
      alert("Error al agendar la cita: " + error.message);
      return;
    }

    const horaEtiqueta =
      HORARIOS.find((h) => h.valor === hora)?.etiqueta || hora;

    const mensaje = [
      "Hola! Acabo de agendar una cita en Barber Studio:",
      "• Cliente: " + nombre.trim(),
      "• Servicio: " +
        servicioSeleccionado.nombre +
        " ($" +
        servicioSeleccionado.precio +
        ")",
      "• Fecha: " + fecha,
      "• Hora: " + horaEtiqueta,
    ].join("\n");

    const url =
      "https://wa.me/" +
      BARBERO_WHATSAPP +
      "?text=" +
      encodeURIComponent(mensaje);

    window.open(url, "_blank");

    setNombre("");
    setWhatsapp("");
    await cargarHorasOcupadas(fecha, true);
    alert("¡Cita agendada! Se abrirá WhatsApp para confirmar con el barbero.");
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <p className="text-amber-500 font-bold tracking-widest text-sm uppercase">
            ✂ BARBER STUDIO
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">
            Reserva tu corte sin esperar
          </h1>
          <p className="text-sm text-zinc-400 mt-2">
            Elige tu servicio y bloquea tu hora. Atendemos de 8:00 AM a 10:00 PM.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <section>
            <h2 className="text-xs font-bold text-amber-500 tracking-wider uppercase mb-3">
              1. ELIGE EL SERVICIO
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SERVICIOS.map((s, idx) => {
                const activo = servicioIdx === idx;
                return (
                  <button
                    key={s.nombre}
                    type="button"
                    onClick={() => setServicioIdx(idx)}
                    className={`p-4 rounded-xl border text-left flex items-center justify-between transition ${
                      activo
                        ? "bg-amber-500/20 border-amber-500 text-zinc-100"
                        : "bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-700"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold leading-tight">
                        {s.nombre}
                      </div>
                      <div className="text-xs text-zinc-400 mt-1">
                        {s.duracion}
                      </div>
                    </div>
                    <div className="text-base font-bold text-amber-400 ml-2">
                      ${s.precio}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-xs font-bold text-amber-500 tracking-wider uppercase mb-3">
              2. FECHA Y HORA DISPONIBLE
            </h2>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-5">
              <div>
                <div className="flex items-center justify-between mb-3 gap-2">
                  <p className="text-xs text-zinc-400">
                    Selecciona el día (desliza para ver más)
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moverCarrusel("izq")}
                      className="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-zinc-200 text-sm font-bold"
                      aria-label="Ver días anteriores"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => moverCarrusel("der")}
                      className="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-zinc-200 text-sm font-bold"
                      aria-label="Ver más días"
                    >
                      ›
                    </button>
                  </div>
                </div>

                <div
                  ref={carruselRef}
                  className="flex gap-2 overflow-x-auto pb-2 scroll-smooth"
                >
                  {dias.map((d) => {
                    const activo = fecha === d.fechaISO;
                    return (
                      <button
                        key={d.fechaISO}
                        type="button"
                        onClick={() => setFecha(d.fechaISO)}
                        className={`shrink-0 w-[72px] py-2.5 px-2 rounded-xl border text-center transition ${
                          activo
                            ? "bg-amber-500 text-zinc-950 border-amber-500 font-bold"
                            : "bg-zinc-950 text-zinc-200 border-zinc-800 hover:border-zinc-600"
                        }`}
                      >
                        <div className="text-[10px] uppercase tracking-wide">
                          {d.etiquetaTop}
                        </div>
                        <div className="text-lg font-bold leading-tight mt-0.5">
                          {d.numeroDia}
                        </div>
                        <div className="text-[10px] uppercase">{d.mes}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                {cargandoHoras ? (
                  <p className="text-xs text-zinc-400 bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center">
                    Cargando disponibilidad...
                  </p>
                ) : diaPausado ? (
                  <p className="text-xs text-red-300 bg-red-950/50 border border-red-800 rounded-xl p-3 text-center font-semibold">
                    ⛔ El barbero no recibirá citas este día. Selecciona otro día.
                  </p>
                ) : horariosDisponibles.length === 0 ? (
                  <p className="text-xs text-amber-400 bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-center">
                    Ya no quedan horas disponibles para este día. Selecciona
                    otro día.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {horariosDisponibles.map((h) => {
                      const activo = hora === h.valor;
                      return (
                        <button
                          key={h.valor}
                          type="button"
                          onClick={() => setHora(h.valor)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition ${
                            activo
                              ? "bg-amber-500 text-zinc-950 border-amber-500"
                              : "bg-zinc-950 text-zinc-200 border-zinc-800 hover:border-zinc-600"
                          }`}
                        >
                          {h.etiqueta}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-xs font-bold text-amber-500 tracking-wider uppercase mb-3">
              3. DATOS PARA CONFIRMAR CITA
            </h2>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  Tu nombre
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Carlos Pérez"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  WhatsApp (11 dígitos)
                </label>
                <input
                  type="tel"
                  required
                  maxLength={11}
                  placeholder="Ej. 04121234567"
                  value={whatsapp}
                  onChange={(e) => {
                    const soloDigitos = e.target.value
                      .replace(/\D/g, "")
                      .slice(0, 11);
                    setWhatsapp(soloDigitos);
                  }}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </section>

          <button
            type="submit"
            disabled={diaPausado || guardando || cargandoHoras || !hora}
            className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold py-3.5 rounded-xl transition text-sm"
          >
            {diaPausado
              ? "Agenda cerrada este día"
              : guardando
              ? "Verificando y agendando..."
              : "Confirmar Reserva"}
          </button>
        </form>
      </div>
    </main>
  );
}
