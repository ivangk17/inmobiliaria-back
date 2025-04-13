import express from "express";
import { body, validationResult } from "express-validator";
import { addUser, findByCredential, generateAuthToken } from "../data/user.js";

const usersRouter = express.Router();

usersRouter.post(
  "/register",
  [
    body("email").isEmail().withMessage("El email no es válido"),
    body("password")
      .isLength({ min: 6 })
      .withMessage("La contraseña debe tener al menos 6 caracteres"),
    body("name").notEmpty().withMessage("El nombre es requerido"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const result = await addUser(req.body);
      res.send(result);
    } catch (error) {
      res.status(400).send(error.message);
    }
  }
);

usersRouter.post(
  "/login",
  [
    body("email").isEmail().withMessage("El email no es válido"),
    body("password").notEmpty().withMessage("La contraseña es requerida"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const user = await findByCredential(req.body.email, req.body.password);
      const token = await generateAuthToken(user);
      res.send({ token, user: { email: user.email, name: user.name } });
    } catch (error) {
      res.status(401).send(error.message);
    }
  }
);

export default usersRouter;