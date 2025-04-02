import "dotenv/config";
import express from "express";
import cors from "cors";  // Importa el paquete cors
import usersRouter from "./routes/users.js";
import propiedadesrouter from "./routes/propiedades.js";

const PORT = process.env.PORT;
const app = express();


app.use(cors({
  origin: 'http://localhost:3001', 
  methods: ['GET', 'POST'], 
  allowedHeaders: ['Content-Type'], 
}));

app.use(express.json());
app.use("/api/users", usersRouter);
app.use("/api/propiedades", propiedadesrouter);

app.listen(PORT, () => {
  console.log("Servidor Web en el puerto:", PORT);
});
