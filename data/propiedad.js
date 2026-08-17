import { ObjectId } from "mongodb";
import getConnection from "./connection.js";
import multer from "multer";
import cloudinary from "./cloudinary.js";
import AppError from "./AppError.js";
import path from "path";

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const filetypes = /jpeg|jpg|png/;
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = filetypes.test(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error("Solo se permiten imágenes (JPG, PNG)"));
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  // files acota el total (1 principal + 10 adicionales); sin esto multer acepta
  // 21 archivos de 5MB en memoria por request.
  limits: { fileSize: 5 * 1024 * 1024, files: 11, fields: 20 },
});

const DATABASE = process.env.DATABASE;
const PROPIEDADES_COLLECTION = process.env.PROPIEDADES_COLECCTION;

const isValueProvided = (value) => value !== undefined && value !== null && value !== "";

// El input del usuario va a un $regex que evalúa el servidor de Mongo: sin
// escapar, un patrón tipo "(a+)+$" es un ReDoS contra la base.
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MAX_LIMIT = 50;

// Normaliza ?page&limit con tope duro, para no devolver la colección entera.
function parsePaginacion({ page, limit } = {}) {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || MAX_LIMIT, 1), MAX_LIMIT);
  return { page: parsedPage, limit: parsedLimit, skip: (parsedPage - 1) * parsedLimit };
}

const trimOrEmpty = (value) => (typeof value === "string" ? value.trim() : "");

const MSG_ERROR_NOMBRE_EXISTE = "El nombre de la propiedad ya existe";
const MSG_ERROR_TITULO_LONGITUD = "El título debe tener entre 4 y 50 caracteres";
const MSG_ERROR_HABITACIONES = "El número de habitaciones debe estar entre 0 y 20";
const MSG_ERROR_BANOS = "El número de baños debe estar entre 0 y 20";
const MSG_ERROR_SUPERFICIE = "La superficie debe estar entre 0 y 10000 m²";
const MSG_ERROR_UBICACION_LONGITUD = "La ubicación debe tener entre 3 y 60 caracteres";
const MSG_ERROR_DESCRIPCION_LONGITUD = "La descripción debe tener entre 10 y 500 caracteres si se proporciona";

function validatePropiedad(propiedad, isUpdate = false) {
  const errors = [];

  if (!isUpdate || (isUpdate && propiedad.titulo)) {
    if (!propiedad.titulo || typeof propiedad.titulo !== "string") {
      errors.push("El título es obligatorio y debe ser una cadena de texto");
    } else if (propiedad.titulo.length < 4 || propiedad.titulo.length > 50) {
      errors.push(MSG_ERROR_TITULO_LONGITUD);
    }
  }

  if (!isUpdate || (isUpdate && propiedad.tipo)) {
    if (!propiedad.tipo || typeof propiedad.tipo !== "string") {
      errors.push("El tipo de propiedad es obligatorio y debe ser una cadena de texto");
    }
  }

  if (!isUpdate || (isUpdate && propiedad.habitaciones !== undefined)) {
    if (propiedad.habitaciones === undefined || isNaN(propiedad.habitaciones)) {
      errors.push("El número de habitaciones es obligatorio y debe ser un número válido");
    } else {
      const habitaciones = parseInt(propiedad.habitaciones);
      if (habitaciones < 0 || habitaciones > 20) {
        errors.push(MSG_ERROR_HABITACIONES);
      }
    }
  }

  if (!isUpdate || (isUpdate && propiedad.banos !== undefined)) {
    if (propiedad.banos === undefined || isNaN(propiedad.banos)) {
      errors.push("El número de baños es obligatorio y debe ser un número válido");
    } else {
      const banos = parseInt(propiedad.banos);
      if (banos < 0 || banos > 20) {
        errors.push(MSG_ERROR_BANOS);
      }
    }
  }

  if (!isUpdate || (isUpdate && propiedad.superficie !== undefined)) {
    if (propiedad.superficie === undefined || isNaN(propiedad.superficie)) {
      errors.push("La superficie es obligatoria y debe ser un número válido");
    } else {
      const superficie = parseInt(propiedad.superficie);
      if (superficie < 0 || superficie > 10000) {
        errors.push(MSG_ERROR_SUPERFICIE);
      }
    }
  }

  if (!isUpdate || (isUpdate && propiedad.ubicacion)) {
    if (!propiedad.ubicacion || typeof propiedad.ubicacion !== "string") {
      errors.push("La ubicación es obligatoria y debe ser una cadena de texto");
    } else if (propiedad.ubicacion.length < 3 || propiedad.ubicacion.length > 60) {
      errors.push(MSG_ERROR_UBICACION_LONGITUD);
    }
  }

  if (!isUpdate || (isUpdate && propiedad.garage !== undefined)) {
    if (propiedad.garage === undefined || typeof propiedad.garage !== "boolean") {
      errors.push("El campo garage es obligatorio y debe ser un booleano");
    }
  }

  if (!isUpdate || (isUpdate && propiedad.tipoOperacion !== undefined)) {
    if (propiedad.tipoOperacion === undefined || typeof propiedad.tipoOperacion !== "string") {
      errors.push("El tipo de operación es obligatorio y debe ser una cadena de texto");
    } else {
      const tiposValidos = ["venta", "alquiler", "fondo_comercio"];
      if (!tiposValidos.includes(propiedad.tipoOperacion.toLowerCase())) {
        errors.push("El tipo de operación debe ser: venta, alquiler o fondo_comercio");
      }
    }
  }

  if (propiedad.descripcion && typeof propiedad.descripcion === "string") {
    if (propiedad.descripcion.length < 10 || propiedad.descripcion.length > 500) {
      errors.push(MSG_ERROR_DESCRIPCION_LONGITUD);
    }
  }

  if (propiedad.destacada !== undefined && typeof propiedad.destacada !== "boolean") {
    errors.push("El campo destacada debe ser un booleano si se proporciona");
  }

  if (propiedad.precioARG !== undefined && propiedad.precioARG !== null && propiedad.precioARG !== "") {
    if (isNaN(propiedad.precioARG)) {
      errors.push("El precio en ARG debe ser un número válido si se proporciona");
    } else {
      const precioARG = parseFloat(propiedad.precioARG);
      if (precioARG < 0) {
        errors.push("El precio en ARG no puede ser negativo");
      }
    }
  }

  if (propiedad.precioDOL !== undefined && propiedad.precioDOL !== null && propiedad.precioDOL !== "") {
    if (isNaN(propiedad.precioDOL)) {
      errors.push("El precio en DOL debe ser un número válido si se proporciona");
    } else {
      const precioDOL = parseFloat(propiedad.precioDOL);
      if (precioDOL < 0) {
        errors.push("El precio en DOL no puede ser negativo");
      }
    }
  }

  return errors;
}

// Sube un archivo a Cloudinary y devuelve el resultado
function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: "propiedades" },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    uploadStream.end(file.buffer);
  });
}

// Extrae el public_id de una URL de Cloudinary para poder borrarla
function getCloudinaryPublicId(url) {
  if (!url || !url.includes("cloudinary.com")) return null;
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[^.]+$/);
  return match ? match[1] : null;
}

async function deleteCloudinaryImages(urls) {
  const publicIds = urls.map(getCloudinaryPublicId).filter(Boolean);
  if (publicIds.length === 0) return;
  await Promise.all(publicIds.map((id) => cloudinary.uploader.destroy(id)));
}

export async function addPropiedad(propiedad, imagenPrincipalFile, imagenesAdicionalesFiles) {
  const clientmongo = await getConnection();

  const parsedPropiedad = {
    titulo: trimOrEmpty(propiedad.titulo),
    tipo: trimOrEmpty(propiedad.tipo),
    habitaciones: isValueProvided(propiedad.habitaciones) ? parseInt(propiedad.habitaciones, 10) : undefined,
    banos: isValueProvided(propiedad.banos) ? parseInt(propiedad.banos, 10) : undefined,
    garage: propiedad.garage === "true" || propiedad.garage === true,
    superficie: isValueProvided(propiedad.superficie) ? parseInt(propiedad.superficie, 10) : undefined,
    ubicacion: trimOrEmpty(propiedad.ubicacion),
    tipoOperacion: propiedad.tipoOperacion ? propiedad.tipoOperacion.toLowerCase() : "venta",
    descripcion: trimOrEmpty(propiedad.descripcion),
    destacada: propiedad.destacada === "true" || propiedad.destacada === true,
    precioARG: isValueProvided(propiedad.precioARG) ? parseFloat(propiedad.precioARG) : null,
    precioDOL: isValueProvided(propiedad.precioDOL) ? parseFloat(propiedad.precioDOL) : null,
  };

  const validationErrors = validatePropiedad(parsedPropiedad);
  if (validationErrors.length > 0) {
    throw new AppError(400, validationErrors.join("; "));
  }

  const propiedadExistente = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .findOne({ titulo: parsedPropiedad.titulo });
  if (propiedadExistente) {
    throw new AppError(409, MSG_ERROR_NOMBRE_EXISTE);
  }

  // Subir imagen principal e imágenes adicionales en paralelo
  const [imagenPrincipalResult, ...imagenesAdicionalesResults] = await Promise.all([
    imagenPrincipalFile ? uploadToCloudinary(imagenPrincipalFile) : Promise.resolve(null),
    ...(imagenesAdicionalesFiles || []).map(uploadToCloudinary),
  ]);

  const imagenPrincipalUrl = imagenPrincipalResult ? imagenPrincipalResult.secure_url : null;
  const imagenesAdicionalesUrls = imagenesAdicionalesResults.map((r) => r.secure_url);

  const data = {
    titulo: parsedPropiedad.titulo,
    tipo: parsedPropiedad.tipo,
    habitaciones: parsedPropiedad.habitaciones,
    banos: parsedPropiedad.banos,
    garage: parsedPropiedad.garage,
    superficie: parsedPropiedad.superficie,
    ubicacion: parsedPropiedad.ubicacion,
    tipoOperacion: parsedPropiedad.tipoOperacion,
    descripcion: parsedPropiedad.descripcion,
    destacada: parsedPropiedad.destacada || false,
    imagen: imagenPrincipalUrl || "/propiedades/casa.png",
    imagenes: imagenesAdicionalesUrls,
    precioARG: parsedPropiedad.precioARG,
    precioDOL: parsedPropiedad.precioDOL,
    createdAt: new Date(),
  };

  return clientmongo.db(DATABASE).collection(PROPIEDADES_COLLECTION).insertOne(data);
}

export async function updatePropiedad(id, propiedad, imagenPrincipalFile, imagenesAdicionalesFiles) {
  const clientmongo = await getConnection();

  const parsedPropiedad = {
    titulo: trimOrEmpty(propiedad.titulo) || undefined,
    tipo: trimOrEmpty(propiedad.tipo) || undefined,
    habitaciones: isValueProvided(propiedad.habitaciones) ? parseInt(propiedad.habitaciones, 10) : undefined,
    banos: isValueProvided(propiedad.banos) ? parseInt(propiedad.banos, 10) : undefined,
    garage: propiedad.garage !== undefined ? (propiedad.garage === "true" || propiedad.garage === true) : undefined,
    superficie: isValueProvided(propiedad.superficie) ? parseInt(propiedad.superficie, 10) : undefined,
    ubicacion: trimOrEmpty(propiedad.ubicacion) || undefined,
    tipoOperacion: propiedad.tipoOperacion ? propiedad.tipoOperacion.toLowerCase() : undefined,
    descripcion: trimOrEmpty(propiedad.descripcion) || undefined,
    destacada: propiedad.destacada !== undefined ? (propiedad.destacada === "true" || propiedad.destacada === true) : undefined,
    precioARG: propiedad.precioARG !== undefined ? (isValueProvided(propiedad.precioARG) ? parseFloat(propiedad.precioARG) : null) : undefined,
    precioDOL: propiedad.precioDOL !== undefined ? (isValueProvided(propiedad.precioDOL) ? parseFloat(propiedad.precioDOL) : null) : undefined,
  };

  const validationErrors = validatePropiedad(parsedPropiedad, true);
  if (validationErrors.length > 0) {
    throw new AppError(400, validationErrors.join("; "));
  }

  if (parsedPropiedad.titulo) {
    const propiedadExistente = await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLLECTION)
      .findOne({ titulo: parsedPropiedad.titulo, _id: { $ne: new ObjectId(id) } });
    if (propiedadExistente) {
      throw new AppError(409, MSG_ERROR_NOMBRE_EXISTE);
    }
  }

  const currentPropiedad = await getPropiedad(id);

  // Subir nuevas imágenes en paralelo y borrar las viejas de Cloudinary al mismo tiempo
  const uploadPromises = [
    imagenPrincipalFile ? uploadToCloudinary(imagenPrincipalFile) : Promise.resolve(null),
    ...(imagenesAdicionalesFiles && imagenesAdicionalesFiles.length > 0
      ? imagenesAdicionalesFiles.map(uploadToCloudinary)
      : []),
  ];

  const deletePromises = [];
  if (imagenPrincipalFile && currentPropiedad.imagen) {
    deletePromises.push(deleteCloudinaryImages([currentPropiedad.imagen]));
  }
  if (imagenesAdicionalesFiles && imagenesAdicionalesFiles.length > 0 && currentPropiedad.imagenes?.length > 0) {
    deletePromises.push(deleteCloudinaryImages(currentPropiedad.imagenes));
  }

  const [uploadResults] = await Promise.all([
    Promise.all(uploadPromises),
    Promise.all(deletePromises),
  ]);

  const [imagenPrincipalResult, ...imagenesAdicionalesResults] = uploadResults;
  const imagenPrincipalUrl = imagenPrincipalResult ? imagenPrincipalResult.secure_url : currentPropiedad.imagen;
  const imagenesAdicionalesUrls =
    imagenesAdicionalesFiles && imagenesAdicionalesFiles.length > 0
      ? imagenesAdicionalesResults.map((r) => r.secure_url)
      : currentPropiedad.imagenes;

  const updateFields = {};
  if (parsedPropiedad.titulo !== undefined) updateFields.titulo = parsedPropiedad.titulo;
  if (parsedPropiedad.tipo !== undefined) updateFields.tipo = parsedPropiedad.tipo;
  if (parsedPropiedad.habitaciones !== undefined) updateFields.habitaciones = parsedPropiedad.habitaciones;
  if (parsedPropiedad.banos !== undefined) updateFields.banos = parsedPropiedad.banos;
  if (parsedPropiedad.garage !== undefined) updateFields.garage = parsedPropiedad.garage;
  if (parsedPropiedad.superficie !== undefined) updateFields.superficie = parsedPropiedad.superficie;
  if (parsedPropiedad.ubicacion !== undefined) updateFields.ubicacion = parsedPropiedad.ubicacion;
  if (parsedPropiedad.tipoOperacion !== undefined) updateFields.tipoOperacion = parsedPropiedad.tipoOperacion;
  if (parsedPropiedad.descripcion !== undefined) updateFields.descripcion = parsedPropiedad.descripcion;
  if (parsedPropiedad.destacada !== undefined) updateFields.destacada = parsedPropiedad.destacada;
  if (parsedPropiedad.precioARG !== undefined) updateFields.precioARG = parsedPropiedad.precioARG;
  if (parsedPropiedad.precioDOL !== undefined) updateFields.precioDOL = parsedPropiedad.precioDOL;
  updateFields.imagen = imagenPrincipalUrl;
  updateFields.imagenes = imagenesAdicionalesUrls;

  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });
}

export async function getPropiedadesByFilters(filtros) {
  const clientmongo = await getConnection();
  const query = {};

  if (filtros.ubicacion && typeof filtros.ubicacion === "string") {
    query.ubicacion = { $regex: escapeRegex(filtros.ubicacion), $options: "i" };
  }

  if (filtros.tipoOperacion) {
    const tiposOperacion = filtros.tipoOperacion.split(",").map((tipo) => tipo.toLowerCase());
    const orConditions = [{ tipoOperacion: { $in: tiposOperacion } }];

    if (tiposOperacion.includes("venta")) orConditions.push({ enVenta: true });
    if (tiposOperacion.includes("alquiler")) orConditions.push({ enVenta: false });

    query.$or = orConditions;
  }

  if (filtros.tipo) {
    query.tipo = { $in: filtros.tipo.split(",") };
  }

  // habitaciones: si vienen ambos filtros se combinan correctamente
  if (filtros.habitaciones) {
    const habitacionesArray = filtros.habitaciones.split(",").map((h) => parseInt(h));
    query.habitaciones = { ...query.habitaciones, $in: habitacionesArray };
  }
  if (filtros.habitacionesMin) {
    query.habitaciones = { ...query.habitaciones, $gte: parseInt(filtros.habitacionesMin) };
  }

  // banos: mismo enfoque
  if (filtros.banos) {
    const banosArray = filtros.banos.split(",").map((b) => parseInt(b));
    query.banos = { ...query.banos, $in: banosArray };
  }
  if (filtros.banosMin) {
    query.banos = { ...query.banos, $gte: parseInt(filtros.banosMin) };
  }

  if (filtros.garage) {
    query.garage = filtros.garage === "true";
  }

  if (filtros.superficieMin || filtros.superficieMax) {
    query.superficie = {};
    if (filtros.superficieMin) query.superficie.$gte = parseInt(filtros.superficieMin);
    if (filtros.superficieMax) query.superficie.$lte = parseInt(filtros.superficieMax);
  }

  if (filtros.precioARGMin || filtros.precioARGMax) {
    query.precioARG = {};
    if (filtros.precioARGMin) query.precioARG.$gte = parseFloat(filtros.precioARGMin);
    if (filtros.precioARGMax) query.precioARG.$lte = parseFloat(filtros.precioARGMax);
  }

  if (filtros.precioDOLMin || filtros.precioDOLMax) {
    query.precioDOL = {};
    if (filtros.precioDOLMin) query.precioDOL.$gte = parseFloat(filtros.precioDOLMin);
    if (filtros.precioDOLMax) query.precioDOL.$lte = parseFloat(filtros.precioDOLMax);
  }

  // precioMin/precioMax genéricos: la propiedad matchea si su precio en ARG o en DOL cae en el rango
  if (filtros.precioMin || filtros.precioMax) {
    const rango = {};
    if (filtros.precioMin) rango.$gte = parseFloat(filtros.precioMin);
    if (filtros.precioMax) rango.$lte = parseFloat(filtros.precioMax);
    const condicionPrecio = { $or: [{ precioARG: rango }, { precioDOL: rango }] };
    query.$and = [...(query.$and || []), condicionPrecio];
  }

  const { page, limit, skip } = parsePaginacion(filtros);
  const coleccion = clientmongo.db(DATABASE).collection(PROPIEDADES_COLLECTION);

  const [propiedades, total] = await Promise.all([
    coleccion.find(query).skip(skip).limit(limit).toArray(),
    coleccion.countDocuments(query),
  ]);

  return { items: propiedades.map(normalizarPropiedad), total, page };
}

function normalizarPropiedad(propiedad) {
  if (propiedad.enVenta !== undefined && !propiedad.tipoOperacion) {
    propiedad.tipoOperacion = propiedad.enVenta ? "venta" : "alquiler";
  }
  return propiedad;
}

export async function listarPropiedades(opciones) {
  const clientmongo = await getConnection();
  const { page, limit, skip } = parsePaginacion(opciones);
  const coleccion = clientmongo.db(DATABASE).collection(PROPIEDADES_COLLECTION);

  const [propiedades, total] = await Promise.all([
    coleccion.find().skip(skip).limit(limit).toArray(),
    coleccion.countDocuments(),
  ]);

  return { items: propiedades.map(normalizarPropiedad), total, page };
}

export async function getPropiedad(id) {
  const clientmongo = await getConnection();
  const propiedad = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .findOne({ _id: new ObjectId(id) });

  if (!propiedad) {
    throw new AppError(404, "Propiedad no encontrada");
  }

  return normalizarPropiedad(propiedad);
}

export async function deletePropiedad(id) {
  const clientmongo = await getConnection();

  const propiedad = await getPropiedad(id);

  // Borrar imágenes de Cloudinary en paralelo con la eliminación en MongoDB
  const urlsABorrar = [
    propiedad.imagen,
    ...(propiedad.imagenes || []),
  ].filter(Boolean);

  const [, result] = await Promise.all([
    deleteCloudinaryImages(urlsABorrar),
    clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLLECTION)
      .deleteOne({ _id: new ObjectId(id) }),
  ]);

  return { deletedCount: result.deletedCount };
}

export async function getPropiedadesDestacadas() {
  const clientmongo = await getConnection();
  const propiedades = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .find({ destacada: true })
    .limit(3)
    .toArray();

  return propiedades.map(normalizarPropiedad);
}

export async function cambiarPropiedadDestacada(id, destacada) {
  const clientmongo = await getConnection();

  if (typeof destacada !== "boolean") {
    throw new AppError(400, "El campo destacada debe ser un booleano");
  }

  if (destacada) {
    const destacadasCount = await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLLECTION)
      .countDocuments({ destacada: true });
    if (destacadasCount >= 3) {
      throw new AppError(409, "No se pueden destacar más de 3 propiedades.");
    }
  }

  const result = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { destacada } },
      { returnDocument: "after" }
    );

  if (!result) {
    throw new AppError(404, "Propiedad no encontrada");
  }

  return result;
}

export { upload };
