import express from "express";
import rateLimit from "express-rate-limit";
import { addUser, findByCredential, generateAuthToken } from "../data/user.js";
import authMiddleware from "../middleware/auth.js";

const usersRouter = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: "Demasiados intentos de inicio de sesión, intente de nuevo en 15 minutos" },
  standardHeaders: true,
  legacyHeaders: false,
});

// Solo un admin autenticado puede crear nuevos usuarios.
// Para crear el primer usuario en una base vacía, setear ALLOW_OPEN_REGISTER=true temporalmente.
const registerGuard = (req, res, next) => {
  if (process.env.ALLOW_OPEN_REGISTER === "true") {
    return next();
  }
  return authMiddleware(req, res, () => {
    if (req.user?.role !== "admin") {
      return res.status(403).json({ message: "Se requieren permisos de administrador" });
    }
    next();
  });
};

usersRouter.post("/register", loginLimiter, registerGuard, async (req, res) => {
  try {
    const result = await addUser(req.body);
    res.send(result);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

usersRouter.post("/login", loginLimiter, async (req, res) => {
  try {
    const user = await findByCredential(req.body.email, req.body.password);
    const token = await generateAuthToken(user);
    res.send({ token, user: { _id: user._id, email: user.email, name: user.name } });
  } catch (error) {
    res.status(401).send({ message: error.message });
  }
});

export default usersRouter;
