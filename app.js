// ✅ Inicializar Supabase
const client = supabase.createClient(
  "https://gmqeqstbgikpxgpaxnif.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdtcWVxc3RiZ2lrcHhncGF4bmlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk2NjAzMDQsImV4cCI6MjA2NTIzNjMwNH0.7PwRzmlB3sMopump2NVK_dkmILbuun_KwJ_YIm4cpLE"
);

// ✅ REGISTRO usando el backend Express
async function register() {
  const nombre = document.getElementById("nombre").value;
  const email = document.getElementById("regEmail").value;
  const password = document.getElementById("regPassword").value;

  const res = await fetch("http://localhost:3000/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, nombre })
  });

  const data = await res.json();
  if (!res.ok) return alert(data.error || "Error en el registro");

  alert("Registro exitoso, Ahora inicia sesión");
  location.href = "index.html";
}

// LOGIN con Supabase Auth
async function login() {
  const { error } = await client.auth.signInWithPassword({
    email: email.value,
    password: password.value
  });

  if (error) return alert(error.message);

  location.href = "home.html";
}

// Cargar datos al entrar al Home
async function initHome() {
  const { data: session } = await client.auth.getUser();
  const user = session?.user;
  if (!user) return location.href = "index.html";

  // Obtener datos del usuario
  const { data: perfil } = await client
    .from("usuarios")
    .select("*")
    .eq("auth_user_id", user.id)
    .single();

  document.getElementById("userName").textContent = perfil.nombre;
  document.getElementById("saldo").textContent = perfil.saldo;

  cargarHistorial(user.id);
  activarNotificaciones(user.id);
}

//  Transferir usando el backend
async function transferir() {
  const { data: ses } = await client.auth.getUser();
  const user = ses.user;

  const emailDest = document.getElementById("emailDestino").value;
  const amount = parseFloat(document.getElementById("monto").value);

  if (amount <= 0) return alert("Monto inválido");

  // Buscar receptor en Supabase
  const { data: dest } = await client
    .from("usuarios")
    .select("auth_user_id")
    .eq("email", emailDest)
    .single();

  if (!dest) return alert("Usuario destino no encontrado");

  // Hacer request al backend
  const res = await fetch("http://localhost:3000/transfer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fromId: user.id,
      toId: dest.auth_user_id,
      amount
    })
  });

  const data = await res.json();
  if (!res.ok) return alert(data.error);

  alert("✅ Transferencia realizada");
  location.href = "home.html";
}

//  Mostrar historial
async function cargarHistorial(id) {
  const { data } = await client
    .from("transferencias")
    .select("*")
    .or(`emisor.eq.${id},receptor.eq.${id}`)
    .order("fecha", { ascending: false });

  const historial = document.getElementById("historial");
  historial.innerHTML = "";

  data.forEach(t => {
    const tipo = t.emisor === id ? "🔻 Egreso" : "🔺 Ingreso";
    const color = t.emisor === id ? "red" : "green";
    historial.innerHTML += `<li style="color:${color};">${tipo}: $${t.monto}</li>`;
  });
}

//  Notificación realtime
function activarNotificaciones(id) {
  client
    .channel("notifs")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "transferencias" },
      (payload) => {
        const tr = payload.new;
        if (tr.emisor === id || tr.receptor === id) {
          alert("🔔 ¡Nueva transacción detectada!");
          cargarHistorial(id);
        }
      }
    )
    .subscribe();
}

//  Logout
async function logout() {
  await client.auth.signOut();
  location.href = "index.html";
}
