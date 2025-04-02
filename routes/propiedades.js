import express from "express";
import {
  addPropiedad,
  listarPropiedades,
  getPropiedad,
  updatePropiedad,
  deletePropiedad,
  getPropiedadesByFilters
} from "../data/propiedad.js";

const propiedadesrouter = express.Router();

propiedadesrouter.post("/crearPropiedad", async (req, res) => {
  try {
    console.log("Solicitud recibida:", req.body);
    const result = await addPropiedad(req.body);
    res.json(result);
  } catch (error) {
    res.status(400).send(error.message);
  }
});

propiedadesrouter.get("/listarPropiedades", async (req, res) => {
  try {
    const result = await listarPropiedades();
    res.json(result);
  } catch (error) {
    res.status(400).send(error.message);
  }
});

propiedadesrouter.get("/listarPropiedades/:id", async (req, res) => {
  try {
    const result = await getPropiedad(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(400).send(error.message);
  }
});

propiedadesrouter.put("/actualizarPropiedad/:id", async (req, res) => {
  try {
    const result = await updatePropiedad(req.params.id, req.body);
    res.json(result);
  } catch (error) {
    res.status(400).send(error.message);
  }
});

propiedadesrouter.get("/propiedadesfiltros", async (req, res) => {
  try {
    const filtros = req.query;
    const propiedades = await getPropiedadesByFilters(filtros);
    res.json(propiedades);
  } catch (error) {
    console.error("Error en el servidor:", error);
    res.status(500).send("Error en el servidor");
  }
});

propiedadesrouter.delete("/borrarPropiedad/:id", async (req, res) => {
  try {
    const result = await deletePropiedad(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(400).send(error.message);
  }
});

export default propiedadesrouter;