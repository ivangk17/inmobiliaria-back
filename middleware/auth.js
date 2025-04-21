import jwt from "jsonwebtoken";
import winston from "winston";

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

const authMiddleware = (req, res, next) => {
  // Permitir solicitudes OPTIONS sin autenticación
  if (req.method === "OPTIONS") {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    logger.warn("Intento de acceso sin token");
    return res.status(401).json({ message: "No se proporcionó un token de autorización" });
  }

  const token = authHeader.split(" ")[1];
  logger.info("Token recibido:", token);
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    logger.info("Token decodificado:", decoded);
    req.user = decoded;
    next();
  } catch (error) {
    logger.error("Error al verificar el token:", error.message);
    return res.status(401).json({ message: "Token inválido o expirado" });
  }
};

export default authMiddleware;