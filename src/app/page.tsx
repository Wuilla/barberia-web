"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const SERVICIOS = [
  { nombre: "Corte", precio: 8 },
  { nombre: "Barba", precio: 5 },
  { nombre: "Corte + Barba", precio: 13 },
];

const HORARIOS = [
  { valor: "08:00", etiqueta: "08:00 AM" },
  { valor: "09:00", etiqueta: "09:00 AM" },
  { valor: "10:00", etiqueta: "10:00 AM" },
  { valor: "11:00", etiqueta: "11:00 AM" },
  { valor: "12:00", etiqueta: "12:00 PM" },
  { valor: "13:00", etiqueta: "01:00 PM" },
  { valor: "14:00", etiqueta: "02:00 PM" },
  { valor: "15:00", etiqueta: "03:00 PM" },
  { valor: "16:00", etiqueta: "04:00 PM" },
  { valor: "17:00", etiqueta: "05:00 PM" },
  { valor: "18:00", etiqueta: "06:00 PM" },
  { valor: "19:00", etiqueta: "07:00 PM" },
  { valor: "20:00", etiqueta: "08:00 PM" },
  { valor: "21:00", etiqueta: "09:00 PM" },
  { valor: "22:00", etiqueta: "10:00 PM" },
];

const BARBERO_WHATSAPP =
  process.env.NEXT_PUBLIC_BARBERO_WHATSAPP || "584247745173";

export default function HomePage() {
  const [nombre, setNombre] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [servicioIdx, setServicioIdx] = useState(0);
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("08:00");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    setFecha(`${yyyy}-${mm}-${dd}`);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim() || !whatsapp.trim() || !fecha || !hora) {
      alert("Por favor completa todos los campos.");
      return;
    }

    setGuardando(true);
    const servicioSeleccionado = SERVICIOS[servicioIdx];
    const numeroLimpio = whatsapp.replace(/\D/g, "");
    const fechaHoraISO = new Date(`${fecha}T${hora}:00`).toISOString();

    const { error } = await supabase.from("citas").insert([
      {
        cliente_nombre: nombre.trim(),
        cliente_whatsapp: numeroLimpio,
        servicio: servicioSeleccionado.nombre,
        precio: servicioSeleccionado.precio,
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
    const mensaje = `Hola! Acabo de agendar una cita en Barber Studio:\n• Cliente: ${nombre.trim()}\n• Servicio: ${servicioSeleccionado.nombre} ($${servicioSeleccionado.precio})\n• Fecha: ${fecha}\n• Hora: ${horaEtiqueta}`;

    const url = `https://wa.me/${BARBERO_WHATSAPP}?text=${encodeURIComponent(
      mensaje
    )}`;

    window.open(url, "_blank");

    setNombre("");
    setWhatsapp("");
    alert("¡Cita agendada! Se abrirá WhatsApp para confirmar con el barbero.");
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl">
        <div className="text-center mb-6">
          <p className="text-amber-500 font-bold tracking-widest text-sm uppercase">
            ✂ Barber Studio
          </p>
          <h1 className="text-2xl font-bold mt-1">Agenda tu cita</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Horario de atención: 8:00 AM a 10:00 PM
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Tu nombre
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Carlos Pérez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Tu WhatsApp (con código de país, ej: 58412...)
            </label>
            <input
              type="tel"
              required
              placeholder="584121234567"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Servicio
            </label>
            <select
              value={servicioIdx}
              onChange={(e) => setServicioIdx(Number(e.target.value))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            >
              {SERVICIOS.map((s, idx) => (
                <option key={s.nombre} value={idx}>
                  {s.nombre} — ${s.precio}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Fecha</label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Hora</label>
              <select
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
              >
                {HORARIOS.map((h) => (
                  <option key={h.valor} value={h.valor}>
                    {h.etiqueta}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={guardando}
            className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold py-3 rounded-xl transition mt-2"
          >
            {guardando ? "Agendando..." : "Confirmar y enviar por WhatsApp"}
          </button>
        </form>
      </div>
    </main>
  );
}
