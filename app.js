import "dotenv/config";
import express from "express";
import cors from "cors";
import usersRouter from "./routes/users.js";
import propiedadesrouter from "./routes/propiedades.js";
import contactoRoutes from "./routes/contacto.js";
import dotenv from "dotenv";
dotenv.config();

const PORT = process.env.PORT;
const app = express();

// Configuración de CORS
app.use(cors({
  origin: 'http://localhost:3001', // Permitir solicitudes desde el frontend
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], // Incluir todos los métodos necesarios
  allowedHeaders: ['Content-Type', 'Authorization'], // Permitir los headers necesarios
  credentials: true, // Si necesitas enviar cookies o credenciales
}));

// Middleware para manejar solicitudes OPTIONS (preflight)
app.options('*', cors()); // Responder a todas las solicitudes OPTIONS

app.use(express.static("public"));

app.use(express.json());
app.use("/api/users", usersRouter);
app.use("/api/propiedades", propiedadesrouter);
app.use("/api/contacto", contactoRoutes);

app.listen(PORT, () => {
  console.log("Servidor Web en el puerto:", PORT);
});