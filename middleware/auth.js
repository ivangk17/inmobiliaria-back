import jwt from "jsonwebtoken";

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No se proporcionó un token de autorización" });
  }

  const token = authHeader.split(" ")[1];
  console.log("Token recibido:", token); // Añadir para depurar
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("Token decodificado:", decoded); // Añadir para depurar
    req.user = decoded;
    next();
  } catch (error) {
    console.error("Error al verificar el token:", error.message); // Añadir para depurar
    return res.status(401).json({ message: `Token inválido o expirado: ${error.message}` });
  }
};

export default authMiddleware;