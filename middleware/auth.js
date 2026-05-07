import jwt from "jsonwebtoken";
import logger from "../data/logger.js";

const authMiddleware = (req, res, next) => {
  if (req.method === "OPTIONS") {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    logger.warn("Intento de acceso sin token");
    return res.status(401).json({ message: "No se proporcionó un token de autorización" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    logger.error(`Error al verificar el token: ${error.message}`);
    return res.status(401).json({ message: "Token inválido o expirado" });
  }
};

export default authMiddleware;
