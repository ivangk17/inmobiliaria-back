import express from "express";
import {
  addPropiedad,
  listarPropiedades,
  getPropiedad,
  updatePropiedad,
  deletePropiedad,
  getPropiedadesByFilters,
  getPropiedadesDestacadas,
  cambiarPropiedadDestacada,
  upload,
} from "../data/propiedad.js";
import authMiddleware from "../middleware/auth.js";
import { param } from "express-validator";

const propiedadesrouter = express.Router();

const uploadMiddleware = upload.fields([
  { name: "imagenPrincipal", maxCount: 1 },
  { name: "imagenesAdicionales", maxCount: 5 },
]);

// Manejar solicitudes OPTIONS explícitamente
propiedadesrouter.options("/crearPropiedad", (req, res) => {
  console.log("Solicitud OPTIONS recibida para /crearPropiedad");
  res.status(200).end();
});

// Endpoint POST para crear propiedad
propiedadesrouter.post(
  "/crearPropiedad",
  authMiddleware,
  uploadMiddleware,
  async (req, res) => {
    try {
      console.log("Solicitud recibida:", req.body, req.files);
      const imagenPrincipalFile = req.files["imagenPrincipal"]
        ? req.files["imagenPrincipal"][0]
        : null;
      const imagenesAdicionalesFiles = req.files["imagenesAdicionales"]
        ? req.files["imagenesAdicionales"]
        : [];
      const result = await addPropiedad(req.body, imagenPrincipalFile, imagenesAdicionalesFiles);
      res.json(result);
    } catch (error) {
      console.error("Error al crear la propiedad:", error);
      res.status(400).json({ message: error.message });
    }
  }
);

propiedadesrouter.get("/listarPropiedades", async (req, res) => {
  try {
    const result = await listarPropiedades();
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.get(
  "/listarPropiedades/:id",
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    try {
      const result = await getPropiedad(req.params.id);
      res.json(result);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  }
);

propiedadesrouter.put(
  "/actualizarPropiedad/:id",
  authMiddleware,
  uploadMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    try {
      const imagenPrincipalFile = req.files["imagenPrincipal"]
        ? req.files["imagenPrincipal"][0]
        : null;
      const imagenesAdicionalesFiles = req.files["imagenesAdicionales"]
        ? req.files["imagenesAdicionales"]
        : null;
      const result = await updatePropiedad(
        req.params.id,
        req.body,
        imagenPrincipalFile,
        imagenesAdicionalesFiles
      );
      res.json(result);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  }
);

propiedadesrouter.get("/propiedadesfiltros", async (req, res) => {
  try {
    const filtros = req.query;
    const propiedades = await getPropiedadesByFilters(filtros);
    res.json(propiedades);
  } catch (error) {
    console.error("Error en el servidor:", error);
    res.status(500).json({ message: "Error al obtener propiedades por filtros" });
  }
});

propiedadesrouter.delete(
  "/borrarPropiedad/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    try {
      const result = await deletePropiedad(req.params.id);
      res.json(result);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  }
);

propiedadesrouter.get("/destacadas", async (req, res) => {
  try {
    const propiedadesDestacadas = await getPropiedadesDestacadas();
    res.json(propiedadesDestacadas);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.put(
  "/cambiarDestacada/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    try {
      const { destacada } = req.body;
      const propiedad = await cambiarPropiedadDestacada(req.params.id, destacada);
      res.json(propiedad);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  }
);

export default propiedadesrouter;