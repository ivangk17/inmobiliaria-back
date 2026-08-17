import getConnection from "./connection.js";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import AppError from "./AppError.js";

const DATABASE = process.env.DATABASE;
const USERS_COLECCTION = process.env.USERS_COLECCTION;

export async function addUser(user) {
  const clientmongo = await getConnection();

  // Validaciones
  if (typeof user.email === "string") {
    user.email = user.email.trim().toLowerCase();
  }
  if (!user.email || typeof user.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) {
    throw new AppError(400, "El email no es válido");
  }
  if (!user.password || typeof user.password !== "string" || user.password.length < 6) {
    throw new AppError(400, "La contraseña debe tener al menos 6 caracteres");
  }
  if (!user.name || typeof user.name !== "string") {
    throw new AppError(400, "El nombre es requerido");
  }

  const existingUser = await clientmongo
    .db(DATABASE)
    .collection(USERS_COLECCTION)
    .findOne({ email: user.email });

  if (existingUser) {
    throw new AppError(409, "El email ya está registrado");
  }

  // Whitelist explícita: nunca insertar req.body directo (mass assignment).
  // Todos los usuarios del backoffice son admins hoy.
  const data = {
    name: user.name.trim(),
    email: user.email,
    password: await bcryptjs.hash(user.password, 10),
    role: "admin",
    createdAt: new Date(),
  };

  const result = await clientmongo
    .db(DATABASE)
    .collection(USERS_COLECCTION)
    .insertOne(data);

  return result;
}

export async function findByCredential(email, password) {
  const clientmongo = await getConnection();

  if (!email || !password || typeof email !== "string" || typeof password !== "string") {
    throw new AppError(401, "Credenciales no válidas");
  }

  // Se busca también el email tal cual fue ingresado por compatibilidad con usuarios ya guardados sin normalizar
  const user = await clientmongo
    .db(DATABASE)
    .collection(USERS_COLECCTION)
    .findOne({ email: { $in: [email.trim(), email.trim().toLowerCase()] } });

  if (!user) {
    throw new AppError(401, "Credenciales no válidas");
  }

  const isMatch = await bcryptjs.compare(password, user.password);

  if (!isMatch) {
    throw new AppError(401, "Credenciales no válidas");
  }

  return user;
}

export async function generateAuthToken(user) {
  const token = await jwt.sign(
    { _id: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "3h" }
  );
  return token;
}