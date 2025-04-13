import getConnection from "./connection.js";
import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";

export async function addUser(user) {
  const clientmongo = await getConnection();

  // Validar si el usuario ya existe
  const existingUser = await clientmongo
    .db("sample_tp2")
    .collection("users")
    .findOne({ email: user.email });

  if (existingUser) {
    throw new Error("El email ya está registrado");
  }

  // Encriptar la contraseña
  user.password = await bcryptjs.hash(user.password, 10);

  // Insertar el usuario
  const result = await clientmongo
    .db("sample_tp2")
    .collection("users")
    .insertOne(user);

  return result;
}

export async function findByCredential(email, password) {
  const clientmongo = await getConnection();

  const user = await clientmongo
    .db("sample_tp2")
    .collection("users")
    .findOne({ email: email });

  if (!user) {
    throw new Error("Credenciales no validas");
  }

  const isMatch = await bcryptjs.compare(password, user.password);

  if (!isMatch) {
    throw new Error("Credenciales no validas");
  }

  return user;
}

export async function generateAuthToken(user) {
  const token = await jwt.sign(
    { _id: user._id, email: user.email },
    process.env.JWT_SECRET, // Cambiar CLAVE_SECRETA por JWT_SECRET
    { expiresIn: "3h" }
  );
  return token;
}
