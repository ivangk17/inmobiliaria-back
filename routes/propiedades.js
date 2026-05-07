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
import { param, validationResult } from "express-validator";

const propiedadesrouter = express.Router();

const respondValidationErrors = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const message = errors.array().map((error) => error.msg).join("; ");
    res.status(400).json({ message });
    return true;
  }
  return false;
};

const uploadMiddleware = upload.fields([
  { name: "imagenPrincipal", maxCount: 1 },
  { name: "imagenesAdicionales", maxCount: 20 },
]);

propiedadesrouter.post("/crearPropiedad", authMiddleware, async (req, res) => {
  uploadMiddleware(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    try {
      const imagenPrincipalFile = req.files["imagenPrincipal"]?.[0] ?? null;
      const imagenesAdicionalesFiles = req.files["imagenesAdicionales"] ?? [];
      const result = await addPropiedad(req.body, imagenPrincipalFile, imagenesAdicionalesFiles);
      res.json(result);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  });
});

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
    if (respondValidationErrors(req, res)) return;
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
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    if (respondValidationErrors(req, res)) return;
    uploadMiddleware(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ message: err.message });
      }
      try {
        const imagenPrincipalFile = req.files["imagenPrincipal"]?.[0] ?? null;
        const imagenesAdicionalesFiles = req.files["imagenesAdicionales"] ?? null;
        const result = await updatePropiedad(req.params.id, req.body, imagenPrincipalFile, imagenesAdicionalesFiles);
        res.json(result);
      } catch (error) {
        res.status(400).json({ message: error.message });
      }
    });
  }
);

propiedadesrouter.get("/propiedadesfiltros", async (req, res) => {
  try {
    const propiedades = await getPropiedadesByFilters(req.query);
    res.json(propiedades);
  } catch (error) {
    res.status(500).json({ message: "Error al obtener propiedades por filtros" });
  }
});

propiedadesrouter.delete(
  "/borrarPropiedad/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    if (respondValidationErrors(req, res)) return;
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
    if (respondValidationErrors(req, res)) return;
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
