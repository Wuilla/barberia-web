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
    setFecha(`${yyyy}-${mm}-${dd}`); }, []);  const handleSubmit = async (e: React.FormEvent) => { e.preventDefault();  if (!nombre.trim() \vert{}\vert{} !whatsapp.trim() \vert{}\vert{} !fecha \vert{}\vert{} !hora) { alert("Por favor completa todos los campos."); return; }  setGuardando(true); const servicioSeleccionado = SERVICIOS[servicioIdx]; const numeroLimpio = whatsapp.replace(/\D/g, ""); const fechaHoraISO = new Date(`${fecha
