// Tests de integración: levantan el server real contra una base descartable.
// Correr con `npm test`. Requiere el .env con MONGODB apuntando a un cluster accesible.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import "dotenv/config";

const DB_TEST = "inmobiliaria_test";
const SECRET = "test-secret-de-al-menos-32-caracteres-para-pasar-la-validacion";
const PORT = 3999;
const BASE = `http://localhost:${PORT}`;

process.env.DATABASE = DB_TEST;
process.env.JWT_SECRET = SECRET;

const { addUser } = await import("../data/user.js");
const conn = await import("../data/connection.js");
const jwt = (await import("jsonwebtoken")).default;

let server;
let client;

const tokenAdmin = jwt.sign({ _id: "1", email: "admin@test.com", role: "admin" }, SECRET, { expiresIn: "1h" });
const tokenSinRol = jwt.sign({ _id: "1", email: "admin@test.com" }, SECRET, { expiresIn: "1h" });

const post = (ruta, body, headers = {}) =>
  fetch(BASE + ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

before(async () => {
  server = spawn(process.execPath, ["./app.js"], {
    env: {
      ...process.env,
      DATABASE: DB_TEST,
      JWT_SECRET: SECRET,
      PORT: String(PORT),
      RESEND_API_KEY: "test",
      NODE_ENV: "test",
    },
    stdio: "ignore",
  });

  client = await conn.default();
  const db = client.db(DB_TEST);
  await db.collection(process.env.USERS_COLECCTION).deleteMany({});
  await db.collection(process.env.PROPIEDADES_COLECCTION).deleteMany({});

  await addUser({ name: "Admin", email: "admin@test.com", password: "secreto123" });

  await db.collection(process.env.PROPIEDADES_COLECCTION).insertMany([
    { titulo: "Casa barata", tipo: "casa", precioDOL: 50000, precioARG: null, tipoOperacion: "venta" },
    { titulo: "Casa cara", tipo: "casa", precioDOL: 120000, precioARG: null, tipoOperacion: "venta" },
    { titulo: "Depto en pesos", tipo: "depto", precioDOL: null, precioARG: 30000000, tipoOperacion: "venta" },
  ]);

  // Esperar a que el server levante
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(BASE + "/")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("el server no levantó a tiempo");
});

after(async () => {
  server?.kill();
  await client.db(DB_TEST).dropDatabase();
  await conn.closeConnection();
});

test("login con credenciales correctas devuelve token con role", async () => {
  const res = await post("/api/users/login", { email: "admin@test.com", password: "secreto123" });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.token);
  assert.equal(jwt.verify(body.token, SECRET).role, "admin");
  assert.equal(body.user.email, "admin@test.com");
  assert.equal(body.user.password, undefined, "no debe devolver el password");
});

test("login con password incorrecta devuelve 401", async () => {
  const res = await post("/api/users/login", { email: "admin@test.com", password: "incorrecta" });
  assert.equal(res.status, 401);
  assert.equal((await res.json()).message, "Credenciales no válidas");
});

test("login con usuario inexistente devuelve 401", async () => {
  const res = await post("/api/users/login", { email: "nadie@test.com", password: "secreto123" });
  assert.equal(res.status, 401);
  // Mismo mensaje que password incorrecta: no revela si el email existe
  assert.equal((await res.json()).message, "Credenciales no válidas");
});

test("register sin token devuelve 401", async () => {
  const res = await post("/api/users/register", { name: "X", email: "x@test.com", password: "secreto123" });
  assert.equal(res.status, 401);
});

test("register con token sin rol admin devuelve 403", async () => {
  const res = await post(
    "/api/users/register",
    { name: "X", email: "x@test.com", password: "secreto123" },
    { Authorization: `Bearer ${tokenSinRol}` }
  );
  assert.equal(res.status, 403);
  assert.equal((await res.json()).message, "Se requieren permisos de administrador");
});

test("register con email duplicado devuelve 409", async () => {
  const res = await post(
    "/api/users/register",
    { name: "Otro", email: "admin@test.com", password: "secreto123" },
    { Authorization: `Bearer ${tokenAdmin}` }
  );
  assert.equal(res.status, 409);
  assert.equal((await res.json()).message, "El email ya está registrado");
});

test("filtro precioMin/precioMax matchea por precioDOL o precioARG", async () => {
  const res = await fetch(`${BASE}/api/propiedades/propiedadesfiltros?precioMin=40000&precioMax=100000`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(Object.keys(body).sort(), ["items", "page", "total"]);
  assert.equal(body.total, 1);
  assert.equal(body.items[0].titulo, "Casa barata");
});

test("filtro precioMin/precioMax incluye propiedades cotizadas en pesos", async () => {
  const res = await fetch(`${BASE}/api/propiedades/propiedadesfiltros?precioMin=20000000&precioMax=40000000`);
  const body = await res.json();
  assert.equal(body.total, 1);
  assert.equal(body.items[0].titulo, "Depto en pesos");
});

test("paginación respeta el cap de 50 y devuelve total real", async () => {
  const res = await fetch(`${BASE}/api/propiedades/listarPropiedades?page=1&limit=2`);
  const body = await res.json();
  assert.equal(body.items.length, 2);
  assert.equal(body.total, 3);
  assert.equal(body.page, 1);

  const pagina2 = await (await fetch(`${BASE}/api/propiedades/listarPropiedades?page=2&limit=2`)).json();
  assert.equal(pagina2.items.length, 1);
  assert.equal(pagina2.page, 2);

  const capeado = await (await fetch(`${BASE}/api/propiedades/listarPropiedades?limit=999`)).json();
  assert.ok(capeado.items.length <= 50);
});

test("ubicacion con metacaracteres de regex no explota ni matchea de más", async () => {
  const res = await fetch(`${BASE}/api/propiedades/propiedadesfiltros?ubicacion=${encodeURIComponent("(a+)+$")}`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).total, 0);
});

test("ruta inexistente devuelve 404 en JSON", async () => {
  const res = await fetch(BASE + "/api/no-existe");
  assert.equal(res.status, 404);
  assert.equal((await res.json()).message, "Recurso no encontrado");
});
