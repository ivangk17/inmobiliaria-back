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
import path from "path";

const REQUIRED_ENV_VARS = ["MONGODB", "DATABASE", "PROPIEDADES_COLECCTION", "USERS_COLECCTION", "JWT_SECRET"];
const missingEnvVars = REQUIRED_ENV_VARS.filter((name) => !process.env[name]);
if (missingEnvVars.length > 0) {
  logger.error(`Faltan variables de entorno requeridas: ${missingEnvVars.join(", ")}`);
  process.exit(1);
}

getConnection().then(() => {
  const PORT = process.env.PORT || 3000;
  const app = express();

  const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "https://inmobiliaria-front-gt1cayrc7-ivangk17s-projects.vercel.app",
    "https://inmobiliaria-front-nu.vercel.app",
    "https://inmobiliaria-front-md3ou7c39-ivangk17s-projects.vercel.app",
    "https://fiorejfolinopropiedades.vercel.app",
    "https://www.fiorejfolinopropiedades.ar",
    process.env.FRONTEND_URL,
  ].filter(Boolean);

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

  app.use(helmet());
  app.use(cors(corsOptions));
  app.options("*", cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.static(path.join(process.cwd(), "public")));

  app.get("/", (req, res) => {
    res.status(200).json({ message: "Bienvenido a la API de Inmobiliaria" });
  });

  app.head("/", (req, res) => {
    res.status(200).end();
  });

  app.use("/api/users", usersRouter);
  app.use("/api/propiedades", propiedadesrouter);
  app.use("/api/contacto", contactoRoutes);

  app.use((err, req, res, next) => {
    if (err.message === "Not allowed by CORS") {
      return res.status(403).json({ message: "Origen no permitido" });
    }
    logger.error(err.stack);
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
