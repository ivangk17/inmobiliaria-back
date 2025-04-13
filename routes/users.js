import express from "express";
import { addUser, findByCredential, generateAuthToken } from "../data/user.js";

const usersRouter = express.Router();

usersRouter.post("/register", async (req, res) => {
  try {
    const result = await addUser(req.body);
    res.send(result);
  } catch (error) {
    res.status(400).send({ message: error.message });
  }
});

usersRouter.post("/login", async (req, res) => {
  try {
    const user = await findByCredential(req.body.email, req.body.password);
    const token = await generateAuthToken(user);
    res.send({ token, user: { _id: user._id, email: user.email, name: user.name } });
  } catch (error) {
    res.status(401).send({ message: error.message });
  }
});

export default usersRouter;