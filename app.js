import "dotenv/config";
import express from "express";
import cors from "cors";
import usersRouter from "./routes/users.js";
import propiedadesrouter from "./routes/propiedades.js";
import contactoRoutes from "./routes/contacto.js";
import winston from "winston";
import { closeConnection } from "./data/connection.js";
import getConnection from "./data/connection.js";
import path from "path";

const logger = winston.createLogger({
  level: "info",
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: "error.log", level: "error" }),
    new winston.transports.File({ filename: "combined.log" }),
  ],
});

if (process.env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.simple(),
    })
  );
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

  console.log("Orígenes permitidos:", allowedOrigins);

  app.use(
    cors({
      origin: (origin, callback) => {
        console.log("Solicitud recibida desde origen:", origin);
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          console.log("Origen no permitido por CORS:", origin);
          callback(new Error("Not allowed by CORS"));
        }
      },
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    })
  );

  app.use((req, res, next) => {
    console.log("Método de la solicitud:", req.method);
    console.log("Ruta solicitada:", req.path);
    next();
  });

  app.options("*", cors());

  // Añadimos una ruta para manejar solicitudes HEAD y GET a la raíz
  app.get("/", (req, res) => {
    res.status(200).json({ message: "Bienvenido a la API de Inmobiliaria" });
  });

  app.head("/", (req, res) => {
    res.status(200).end();
  });

  app.use(express.static(path.join(process.cwd(), "public")));
  app.use(express.json());
  app.use("/api/users", usersRouter);
  app.use("/api/propiedades", propiedadesrouter);
  app.use("/api/contacto", contactoRoutes);

  app.use((err, req, res, next) => {
    logger.error(err.stack);
    res.status(500).json({ message: "Error interno del servidor" });
  });

  const server = app.listen(PORT, () => {
    logger.info(`Servidor Web en el puerto: ${PORT}`);
  });

  process.on("SIGINT", async () => {
    logger.info("Cerrando servidor...");
    server.close();
    await closeConnection();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    logger.info("Cerrando servidor...");
    server.close();
    await closeConnection();
    process.exit(0);
  });
}).catch((err) => {
  console.error("❌ No se pudo conectar a MongoDB:", err.message);
});