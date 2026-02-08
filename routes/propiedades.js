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
    const message = errors
      .array()
      .map((error) => error.msg)
      .join("; ");
    res.status(400).json({ message });
    return true;
  }
  return false;
};

// Definimos uploadMiddleware aquí para usarlo solo en el manejador POST
const uploadMiddleware = upload.fields([
  { name: "imagenPrincipal", maxCount: 1 },
  { name: "imagenesAdicionales", maxCount: 20 },
]);

// Endpoint POST para crear propiedad
propiedadesrouter.post("/crearPropiedad", authMiddleware, async (req, res) => {
  // Aplicamos uploadMiddleware solo para solicitudes POST
  uploadMiddleware(req, res, async (err) => {
    if (err) {
      console.error("Error en uploadMiddleware:", err);
      return res.status(400).json({ message: err.message });
    }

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
  });
});

propiedadesrouter.get("/listarPropiedades", async (req, res) => {
  try {
    const result = await listarPropiedades();
    res.json(result);
  } catch (error) {
    console.error("Error al listar propiedades:", error);
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.get(
  "/listarPropiedades/:id",
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    if (respondValidationErrors(req, res)) {
      return;
    }
    try {
      const result = await getPropiedad(req.params.id);
      res.json(result);
    } catch (error) {
      console.error("Error al obtener la propiedad:", error);
      res.status(400).json({ message: error.message });
    }
  }
);

propiedadesrouter.put(
  "/actualizarPropiedad/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    if (respondValidationErrors(req, res)) {
      return;
    }
    uploadMiddleware(req, res, async (err) => {
      if (err) {
        console.error("Error en uploadMiddleware:", err);
        return res.status(400).json({ message: err.message });
      }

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
        console.error("Error al actualizar la propiedad:", error);
        res.status(400).json({ message: error.message });
      }
    });
  }
);

propiedadesrouter.get("/propiedadesfiltros", async (req, res) => {
  try {
    console.log("Filtros recibidos:", req.query);
    const filtros = req.query;
    const propiedades = await getPropiedadesByFilters(filtros);
    console.log("Propiedades encontradas:", propiedades);
    res.json(propiedades);
  } catch (error) {
    console.error("Error al obtener propiedades por filtros:", error);
    res.status(500).json({ message: "Error al obtener propiedades por filtros" });
  }
});

propiedadesrouter.delete(
  "/borrarPropiedad/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    if (respondValidationErrors(req, res)) {
      return;
    }
    try {
      const result = await deletePropiedad(req.params.id);
      res.json(result);
    } catch (error) {
      console.error("Error al borrar la propiedad:", error);
      res.status(400).json({ message: error.message });
    }
  }
);

propiedadesrouter.get("/destacadas", async (req, res) => {
  try {
    const propiedadesDestacadas = await getPropiedadesDestacadas();
    res.json(propiedadesDestacadas);
  } catch (error) {
    console.error("Error al obtener propiedades destacadas:", error);
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.put(
  "/cambiarDestacada/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res) => {
    if (respondValidationErrors(req, res)) {
      return;
    }
    try {
      const { destacada } = req.body;
      const propiedad = await cambiarPropiedadDestacada(req.params.id, destacada);
      res.json(propiedad);
    } catch (error) {
      console.error("Error al cambiar la propiedad destacada:", error);
      res.status(400).json({ message: error.message });
    }
  }
);

export default propiedadesrouter;