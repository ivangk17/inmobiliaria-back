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
import AppError from "../data/AppError.js";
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

// Listados públicos y casi estáticos: 60s de caché sacan la mayor parte de la carga repetida.
const cachePublico = (req, res, next) => {
  res.set("Cache-Control", "public, max-age=60");
  next();
};

const uploadMiddleware = upload.fields([
  { name: "imagenPrincipal", maxCount: 1 },
  { name: "imagenesAdicionales", maxCount: 10 },
]);

// Los errores de multer (tamaño, cantidad, tipo de archivo) son seguros de mostrar.
const correrUpload = (req, res) =>
  new Promise((resolve, reject) =>
    uploadMiddleware(req, res, (err) => (err ? reject(new AppError(400, err.message)) : resolve()))
  );

propiedadesrouter.post("/crearPropiedad", authMiddleware, async (req, res, next) => {
  try {
    await correrUpload(req, res);
    const imagenPrincipalFile = req.files["imagenPrincipal"]?.[0] ?? null;
    const imagenesAdicionalesFiles = req.files["imagenesAdicionales"] ?? [];
    const result = await addPropiedad(req.body, imagenPrincipalFile, imagenesAdicionalesFiles);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

propiedadesrouter.get("/listarPropiedades", cachePublico, async (req, res, next) => {
  try {
    const result = await listarPropiedades(req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

propiedadesrouter.get(
  "/listarPropiedades/:id",
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res, next) => {
    if (respondValidationErrors(req, res)) return;
    try {
      const result = await getPropiedad(req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

propiedadesrouter.put(
  "/actualizarPropiedad/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res, next) => {
    if (respondValidationErrors(req, res)) return;
    try {
      await correrUpload(req, res);
      const imagenPrincipalFile = req.files["imagenPrincipal"]?.[0] ?? null;
      const imagenesAdicionalesFiles = req.files["imagenesAdicionales"] ?? null;
      const result = await updatePropiedad(req.params.id, req.body, imagenPrincipalFile, imagenesAdicionalesFiles);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

propiedadesrouter.get("/propiedadesfiltros", cachePublico, async (req, res, next) => {
  try {
    const propiedades = await getPropiedadesByFilters(req.query);
    res.json(propiedades);
  } catch (error) {
    next(error);
  }
});

propiedadesrouter.delete(
  "/borrarPropiedad/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res, next) => {
    if (respondValidationErrors(req, res)) return;
    try {
      const result = await deletePropiedad(req.params.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

propiedadesrouter.get("/destacadas", cachePublico, async (req, res, next) => {
  try {
    const propiedadesDestacadas = await getPropiedadesDestacadas();
    res.json(propiedadesDestacadas);
  } catch (error) {
    next(error);
  }
});

propiedadesrouter.put(
  "/cambiarDestacada/:id",
  authMiddleware,
  [param("id").isMongoId().withMessage("El ID proporcionado no es válido")],
  async (req, res, next) => {
    if (respondValidationErrors(req, res)) return;
    try {
      const { destacada } = req.body;
      const propiedad = await cambiarPropiedadDestacada(req.params.id, destacada);
      res.json(propiedad);
    } catch (error) {
      next(error);
    }
  }
);

export default propiedadesrouter;
