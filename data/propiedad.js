import { ObjectId } from "mongodb";
import getConnection from "./connection.js";
import multer from "multer";
import cloudinary from "./cloudinary.js";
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
  limits: { fileSize: 5 * 1024 * 1024 },
});

const DATABASE = process.env.DATABASE;
const PROPIEDADES_COLLECTION = process.env.PROPIEDADES_COLECCTION;

const isValueProvided = (value) => value !== undefined && value !== null && value !== "";

// Mensajes de error
const MSG_ERROR_NOMBRE_EXISTE = "El nombre de la propiedad ya existe";
const MSG_ERROR_TITULO_LONGITUD = "El título debe tener entre 4 y 20 caracteres";
const MSG_ERROR_HABITACIONES = "El número de habitaciones debe estar entre 0 y 10";
const MSG_ERROR_BANOS = "El número de baños debe estar entre 0 y 10";
const MSG_ERROR_SUPERFICIE = "La superficie debe estar entre 0 y 10000 m²";
const MSG_ERROR_UBICACION_LONGITUD = "La ubicación debe tener entre 3 y 50 caracteres";
const MSG_ERROR_DESCRIPCION_LONGITUD = "La descripción debe tener entre 10 y 500 caracteres si se proporciona";

// Validaciones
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

  // Validación para precioARG (opcional)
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

  // Validación para precioDOL (opcional)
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

export async function addPropiedad(propiedad, imagenPrincipalFile, imagenesAdicionalesFiles) {
  const clientmongo = await getConnection();

  const parsedPropiedad = {
    titulo: propiedad.titulo || "",
    tipo: propiedad.tipo || "",
    habitaciones: isValueProvided(propiedad.habitaciones) ? parseInt(propiedad.habitaciones, 10) : undefined,
    banos: isValueProvided(propiedad.banos) ? parseInt(propiedad.banos, 10) : undefined,
    garage: propiedad.garage === "true" || propiedad.garage === true,
    superficie: isValueProvided(propiedad.superficie) ? parseInt(propiedad.superficie, 10) : undefined,
    ubicacion: propiedad.ubicacion || "",
    tipoOperacion: propiedad.tipoOperacion ? propiedad.tipoOperacion.toLowerCase() : "venta", 
    descripcion: propiedad.descripcion || "",
    destacada: propiedad.destacada === "true" || propiedad.destacada === true,
    precioARG: isValueProvided(propiedad.precioARG) ? parseFloat(propiedad.precioARG) : null,
    precioDOL: isValueProvided(propiedad.precioDOL) ? parseFloat(propiedad.precioDOL) : null,
  };

  console.log("Datos recibidos en addPropiedad:", parsedPropiedad, imagenPrincipalFile, imagenesAdicionalesFiles);

  const validationErrors = validatePropiedad(parsedPropiedad);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join("; "));
  }

  const propiedadExistente = await getTituloPropiedad(parsedPropiedad.titulo);
  if (propiedadExistente) {
    throw new Error(MSG_ERROR_NOMBRE_EXISTE);
  }

  // Subir imagen principal a Cloudinary
  let imagenPrincipalUrl = null;
  if (imagenPrincipalFile) {
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: "propiedades" },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      uploadStream.end(imagenPrincipalFile.buffer);
    });
    imagenPrincipalUrl = result.secure_url;
  }

  // Subir imágenes adicionales a Cloudinary
  const imagenesAdicionalesUrls = [];
  if (imagenesAdicionalesFiles && imagenesAdicionalesFiles.length > 0) {
    for (const file of imagenesAdicionalesFiles) {
      const result = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: "propiedades" },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        uploadStream.end(file.buffer);
      });
      imagenesAdicionalesUrls.push(result.secure_url);
    }
  }

  return guardarPropiedad(clientmongo, parsedPropiedad, imagenPrincipalUrl, imagenesAdicionalesUrls);
}

async function getTituloPropiedad(titulo) {
  const clientmongo = await getConnection();
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .findOne({ titulo });
}

async function guardarPropiedad(clientmongo, propiedad, imagenPrincipalUrl, imagenesAdicionalesUrls) {
  const data = {
    titulo: propiedad.titulo,
    tipo: propiedad.tipo,
    habitaciones: propiedad.habitaciones,
    banos: propiedad.banos,
    garage: propiedad.garage,
    superficie: propiedad.superficie,
    ubicacion: propiedad.ubicacion,
    tipoOperacion: propiedad.tipoOperacion, // Cambio de enVenta por tipoOperacion
    descripcion: propiedad.descripcion,
    destacada: propiedad.destacada || false,
    imagen: imagenPrincipalUrl || "/propiedades/casa.png",
    imagenes: imagenesAdicionalesUrls || [],
    precioARG: propiedad.precioARG, 
    precioDOL: propiedad.precioDOL, 
    createdAt: new Date(),
  };
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .insertOne(data);
}

export async function updatePropiedad(id, propiedad, imagenPrincipalFile, imagenesAdicionalesFiles) {
  const clientmongo = await getConnection();

  const parsedPropiedad = {
    titulo: propiedad.titulo || undefined,
    tipo: propiedad.tipo || undefined,
    habitaciones: isValueProvided(propiedad.habitaciones) ? parseInt(propiedad.habitaciones, 10) : undefined,
    banos: isValueProvided(propiedad.banos) ? parseInt(propiedad.banos, 10) : undefined,
    garage: propiedad.garage !== undefined ? (propiedad.garage === "true" || propiedad.garage === true) : undefined,
    superficie: isValueProvided(propiedad.superficie) ? parseInt(propiedad.superficie, 10) : undefined,
    ubicacion: propiedad.ubicacion || undefined,
    tipoOperacion: propiedad.tipoOperacion ? propiedad.tipoOperacion.toLowerCase() : undefined, // Cambio de enVenta por tipoOperacion
    descripcion: propiedad.descripcion || undefined,
    destacada: propiedad.destacada !== undefined ? (propiedad.destacada === "true" || propiedad.destacada === true) : undefined,
    precioARG: propiedad.precioARG !== undefined ? (isValueProvided(propiedad.precioARG) ? parseFloat(propiedad.precioARG) : null) : undefined,
    precioDOL: propiedad.precioDOL !== undefined ? (isValueProvided(propiedad.precioDOL) ? parseFloat(propiedad.precioDOL) : null) : undefined,
  };

  const validationErrors = validatePropiedad(parsedPropiedad, true);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join("; "));
  }

  if (parsedPropiedad.titulo) {
    const propiedadExistente = await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLLECTION)
      .findOne({ titulo: parsedPropiedad.titulo, _id: { $ne: new ObjectId(id) } });
    if (propiedadExistente) {
      throw new Error(MSG_ERROR_NOMBRE_EXISTE);
    }
  }

  // Obtener la propiedad actual
  const currentPropiedad = await getPropiedad(id);
  if (!currentPropiedad) {
    throw new Error("Propiedad no encontrada");
  }

  // Subir nueva imagen principal a Cloudinary (si se proporciona)
  let imagenPrincipalUrl = currentPropiedad.imagen;
  if (imagenPrincipalFile) {
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: "propiedades" },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      uploadStream.end(imagenPrincipalFile.buffer);
    });
    imagenPrincipalUrl = result.secure_url;
  }

  // Subir nuevas imágenes adicionales a Cloudinary (si se proporcionan)
  let imagenesAdicionalesUrls = currentPropiedad.imagenes;
  if (imagenesAdicionalesFiles && imagenesAdicionalesFiles.length > 0) {
    imagenesAdicionalesUrls = [];
    for (const file of imagenesAdicionalesFiles) {
      const result = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { folder: "propiedades" },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        uploadStream.end(file.buffer);
      });
      imagenesAdicionalesUrls.push(result.secure_url);
    }
  }

  const updateFields = {};
  if (parsedPropiedad.titulo !== undefined) updateFields.titulo = parsedPropiedad.titulo;
  if (parsedPropiedad.tipo !== undefined) updateFields.tipo = parsedPropiedad.tipo;
  if (parsedPropiedad.habitaciones !== undefined) updateFields.habitaciones = parsedPropiedad.habitaciones;
  if (parsedPropiedad.banos !== undefined) updateFields.banos = parsedPropiedad.banos;
  if (parsedPropiedad.garage !== undefined) updateFields.garage = parsedPropiedad.garage;
  if (parsedPropiedad.superficie !== undefined) updateFields.superficie = parsedPropiedad.superficie;
  if (parsedPropiedad.ubicacion !== undefined) updateFields.ubicacion = parsedPropiedad.ubicacion;
  if (parsedPropiedad.tipoOperacion !== undefined) updateFields.tipoOperacion = parsedPropiedad.tipoOperacion; // Cambio de enVenta por tipoOperacion
  if (parsedPropiedad.descripcion !== undefined) updateFields.descripcion = parsedPropiedad.descripcion;
  if (parsedPropiedad.destacada !== undefined) updateFields.destacada = parsedPropiedad.destacada;
  if (parsedPropiedad.precioARG !== undefined) updateFields.precioARG = parsedPropiedad.precioARG; // Cambio de precio a precioARG
  if (parsedPropiedad.precioDOL !== undefined) updateFields.precioDOL = parsedPropiedad.precioDOL; // Nuevo campo precioDOL
  if (imagenPrincipalFile) updateFields.imagen = imagenPrincipalUrl;
  if (imagenesAdicionalesFiles) updateFields.imagenes = imagenesAdicionalesUrls;

  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });
}

export async function getPropiedadesByFilters(filtros) {
  const clientmongo = await getConnection();
  const query = {};

  if (filtros.ubicacion) {
    query.ubicacion = { $regex: filtros.ubicacion, $options: "i" };
  }

  // Manejar tanto tipoOperacion (nuevo) como enVenta (legacy)
  if (filtros.tipoOperacion) {
    const tiposOperacion = filtros.tipoOperacion.split(",").map(tipo => tipo.toLowerCase());
    
    // Crear consulta que maneje ambos formatos
    const orConditions = [];
    
    // Para propiedades nuevas con tipoOperacion
    orConditions.push({
      tipoOperacion: { $in: tiposOperacion }
    });
    
    // Para propiedades viejas con enVenta (compatibilidad)
    if (tiposOperacion.includes("venta")) {
      orConditions.push({ enVenta: true });
    }
    if (tiposOperacion.includes("alquiler")) {
      orConditions.push({ enVenta: false });
    }
    
    query.$or = orConditions;
  }
  
  if (filtros.tipo) {
    const tipos = filtros.tipo.split(",");
    query.tipo = { $in: tipos };
  }
  
  if (filtros.habitaciones) {
    const habitacionesArray = filtros.habitaciones.split(",").map((h) => parseInt(h));
    query.habitaciones = { $in: habitacionesArray };
  }
  
  if (filtros.habitacionesMin) {
    query.habitaciones = { $gte: parseInt(filtros.habitacionesMin) };
  }
  
  if (filtros.banos) {
    const banosArray = filtros.banos.split(",").map((b) => parseInt(b));
    query.banos = { $in: banosArray };
  }
  
  if (filtros.banosMin) {
    query.banos = { $gte: parseInt(filtros.banosMin) };
  }
  
  if (filtros.garage) {
    query.garage = filtros.garage === "true";
  }
  
  if (filtros.superficieMin || filtros.superficieMax) {
    query.superficie = {};
    if (filtros.superficieMin && filtros.superficieMin !== "") {
      query.superficie.$gte = parseInt(filtros.superficieMin);
    }
    if (filtros.superficieMax && filtros.superficieMax !== "") {
      query.superficie.$lte = parseInt(filtros.superficieMax);
    }
    if (Object.keys(query.superficie).length === 0) {
      delete query.superficie;
    }
  }

  // Filtro para precioARG
  if (filtros.precioARGMin || filtros.precioARGMax) {
    query.precioARG = {};
    if (filtros.precioARGMin && filtros.precioARGMin !== "") {
      query.precioARG.$gte = parseFloat(filtros.precioARGMin);
    }
    if (filtros.precioARGMax && filtros.precioARGMax !== "") {
      query.precioARG.$lte = parseFloat(filtros.precioARGMax);
    }
    if (Object.keys(query.precioARG).length === 0) {
      delete query.precioARG;
    }
  }

  // Filtro para precioDOL
  if (filtros.precioDOLMin || filtros.precioDOLMax) {
    query.precioDOL = {};
    if (filtros.precioDOLMin && filtros.precioDOLMin !== "") {
      query.precioDOL.$gte = parseFloat(filtros.precioDOLMin);
    }
    if (filtros.precioDOLMax && filtros.precioDOLMax !== "") {
      query.precioDOL.$lte = parseFloat(filtros.precioDOLMax);
    }
    if (Object.keys(query.precioDOL).length === 0) {
      delete query.precioDOL;
    }
  }

  try {
    const propiedades = await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLLECTION)
      .find(query)
      .toArray();
    
    // Normalizar todas las propiedades
    return propiedades.map(normalizarPropiedad);
  } catch (error) {
    console.error("Error al obtener propiedades por filtros:", error);
    throw error;
  }
}

// Función para normalizar propiedades (convertir enVenta a tipoOperacion)
function normalizarPropiedad(propiedad) {
  if (propiedad.enVenta !== undefined && !propiedad.tipoOperacion) {
    propiedad.tipoOperacion = propiedad.enVenta ? "venta" : "alquiler";
  }
  return propiedad;
}

export async function listarPropiedades() {
  const clientmongo = await getConnection();
  const propiedades = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .find()
    .toArray();
  
  // Normalizar todas las propiedades
  return propiedades.map(normalizarPropiedad);
}

export async function getPropiedad(id) {
  const clientmongo = await getConnection();
  const propiedad = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .findOne({ _id: new ObjectId(id) });
  
  if (!propiedad) {
    throw new Error("Propiedad no encontrada");
  }
  
  // Normalizar la propiedad
  return normalizarPropiedad(propiedad);
}

export async function deletePropiedad(id) {
  const clientmongo = await getConnection();

  const propiedad = await getPropiedad(id);

  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .deleteOne({ _id: new ObjectId(id) });
}

export async function getPropiedadesDestacadas() {
  const clientmongo = await getConnection();
  const propiedades = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .find({ destacada: true })
    .limit(3)
    .toArray();
  
  // Normalizar todas las propiedades
  return propiedades.map(normalizarPropiedad);
}

export async function cambiarPropiedadDestacada(id, destacada) {
  const clientmongo = await getConnection();

  if (typeof destacada !== "boolean") {
    throw new Error("El campo destacada debe ser un booleano");
  }

  if (destacada) {
    const destacadasCount = await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLLECTION)
      .countDocuments({ destacada: true });
    if (destacadasCount >= 3) {
      throw new Error("No se pueden destacar más de 3 propiedades.");
    }
  }

  const propiedadExistente = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .findOne({ _id: new ObjectId(id) });

  if (!propiedadExistente) {
    throw new Error("Propiedad no encontrada");
  }

  const result = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLLECTION)
    .findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { destacada } },
      { returnDocument: "after" }
    );

  return result;
}

export { upload };