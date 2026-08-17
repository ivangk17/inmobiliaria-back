import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import usersRouter from "./routes/users.js";
import propiedadesrouter from "./routes/propiedades.js";
import contactoRoutes from "./routes/contacto.js";
import logger from "./data/logger.js";
import { closeConnection } from "./data/connection.js";
import getConnection from "./data/connection.js";
import AppError from "./data/AppError.js";

const REQUIRED_ENV_VARS = [
  "MONGODB",
  "DATABASE",
  "PROPIEDADES_COLECCTION",
  "USERS_COLECCTION",
  "JWT_SECRET",
  "RESEND_API_KEY",
  "EMAIL_RECEIVER",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];
const missingEnvVars = REQUIRED_ENV_VARS.filter((name) => !process.env[name]);
if (missingEnvVars.length > 0) {
  logger.error(`Faltan variables de entorno requeridas: ${missingEnvVars.join(", ")}`);
  process.exit(1);
}

if (process.env.JWT_SECRET.length < 32) {
  logger.error("JWT_SECRET es demasiado corto: se requieren al menos 32 caracteres. Generar con: openssl rand -base64 48");
  process.exit(1);
}

getConnection().then(() => {
  const PORT = process.env.PORT || 3000;
  const app = express();

  // Los orígenes de producción se configuran en ALLOWED_ORIGINS (separados por comas).
  // localhost queda fijo para desarrollo.
  const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:3001",
    ...(process.env.ALLOWED_ORIGINS || "").split(",").map((origin) => origin.trim()),
    process.env.FRONTEND_URL,
  ].filter(Boolean);

  if (!process.env.ALLOWED_ORIGINS) {
    logger.warn("ALLOWED_ORIGINS no está configurada: solo se permitirán orígenes de localhost");
  }

  const corsOptions = {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        logger.warn(`Origen no permitido por CORS: ${origin}`);
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  };

  // Render pone un proxy delante: sin esto req.ip es la IP del proxy para todos
  // y los rate limiters comparten un único bucket global.
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors(corsOptions));
  app.options("*", cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));

  app.get("/", (req, res) => {
    res.status(200).json({ message: "Bienvenido a la API de Inmobiliaria" });
  });

  app.head("/", (req, res) => {
    res.status(200).end();
  });

  app.use("/api/users", usersRouter);
  app.use("/api/propiedades", propiedadesrouter);
  app.use("/api/contacto", contactoRoutes);

  app.use((req, res) => {
    res.status(404).json({ message: "Recurso no encontrado" });
  });

  app.use((err, req, res, next) => {
    if (err.message === "Not allowed by CORS") {
      return res.status(403).json({ message: "Origen no permitido" });
    }
    // Solo los AppError son mensajes pensados para el cliente. Cualquier otra cosa
    // (driver de Mongo, Cloudinary, bugs) se loguea entera y sale como 500 genérico.
    if (err instanceof AppError) {
      return res.status(err.status).json({ message: err.message });
    }
    logger.error(`${req.method} ${req.originalUrl} -> ${err.stack || err}`);
    res.status(500).json({ message: "Error interno del servidor" });
  });

  const server = app.listen(PORT, () => {
    logger.info(`Servidor Web en el puerto: ${PORT}`);
  });

  const shutdown = async () => {
    logger.info("Cerrando servidor...");
    server.close();
    await closeConnection();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}).catch((err) => {
  logger.error(`No se pudo conectar a MongoDB: ${err.message}`);
  process.exit(1);
});
