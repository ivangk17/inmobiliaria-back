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

const propiedadesrouter = express.Router();

// Configurar multer para manejar múltiples imágenes
const uploadMiddleware = upload.fields([
  { name: "imagenPrincipal", maxCount: 1 }, // Imagen principal
  { name: "imagenesAdicionales", maxCount: 5 }, // Hasta 5 imágenes adicionales
]);

propiedadesrouter.post("/crearPropiedad", authMiddleware, uploadMiddleware, async (req, res) => {
  try {
    console.log("Solicitud recibida:", req.body, req.files);
    const imagenPrincipalPath = req.files["imagenPrincipal"]
      ? `/uploads/${req.files["imagenPrincipal"][0].filename}`
      : null;
    const imagenesAdicionalesPaths = req.files["imagenesAdicionales"]
      ? req.files["imagenesAdicionales"].map((file) => `/uploads/${file.filename}`)
      : [];
    const result = await addPropiedad(req.body, imagenPrincipalPath, imagenesAdicionalesPaths);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.get("/listarPropiedades", async (req, res) => {
  try {
    const result = await listarPropiedades();
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.get("/listarPropiedades/:id", async (req, res) => {
  try {
    const result = await getPropiedad(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.put("/actualizarPropiedad/:id", authMiddleware, uploadMiddleware, async (req, res) => {
  try {
    const imagenPrincipalPath = req.files["imagenPrincipal"]
      ? `/uploads/${req.files["imagenPrincipal"][0].filename}`
      : null;
    const imagenesAdicionalesPaths = req.files["imagenesAdicionales"]
      ? req.files["imagenesAdicionales"].map((file) => `/uploads/${file.filename}`)
      : null; // Si no se suben nuevas imágenes adicionales, no modificamos el campo
    const result = await updatePropiedad(req.params.id, req.body, imagenPrincipalPath, imagenesAdicionalesPaths);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.get("/propiedadesfiltros", async (req, res) => {
  try {
    const filtros = req.query;
    const propiedades = await getPropiedadesByFilters(filtros);
    res.json(propiedades);
  } catch (error) {
    console.error("Error en el servidor:", error);
    res.status(500).json({ message: "Error en el servidor" });
  }
});

propiedadesrouter.delete("/borrarPropiedad/:id", authMiddleware, async (req, res) => {
  try {
    const result = await deletePropiedad(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.get("/destacadas", async (req, res) => {
  try {
    const propiedadesDestacadas = await getPropiedadesDestacadas();
    res.json(propiedadesDestacadas);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

propiedadesrouter.put("/cambiarDestacada/:id", authMiddleware, async (req, res) => {
  try {
    const { destacada } = req.body;
    const propiedad = await cambiarPropiedadDestacada(req.params.id, destacada);
    res.json(propiedad);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

export default propiedadesrouter;