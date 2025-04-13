import { ObjectId } from "mongodb";
import getConnection from "./connection.js";
import multer from "multer";
import path from "path";

// Configuración de multer para subir imágenes
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/uploads/"); // Carpeta donde se guardarán las imágenes
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname)); // Nombre único para la imagen
  },
});

// Filtro para aceptar solo imágenes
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

// Configuración de multer para múltiples imágenes
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // Límite de 5MB por imagen
});

const DATABASE = process.env.DATABASE;
const PROPIEDADES_COLECCTION = process.env.PROPIEDADES_COLECCTION;

// Mensajes de error
const MSG_ERROR_NOMBRE_EXISTE = "El nombre de la propiedad ya existe";
const MSG_ERROR_CAMPOS_OBLIGATORIOS = "Todos los campos obligatorios deben estar completos (título, tipo, habitaciones, baños, superficie, ubicación, garage, enVenta)";
const MSG_ERROR_CAMPO_NUMERICO_INVALIDO = "Los campos numéricos (habitaciones, baños, superficie) deben ser números válidos";
const MSG_ERROR_TITULO_LONGITUD = "El título debe tener entre 4 y 20 caracteres";
const MSG_ERROR_HABITACIONES = "El número de habitaciones debe estar entre 0 y 10";
const MSG_ERROR_BANOS = "El número de baños debe estar entre 0 y 10";
const MSG_ERROR_SUPERFICIE = "La superficie debe estar entre 0 y 10000 m²";
const MSG_ERROR_UBICACION_LONGITUD = "La ubicación debe tener entre 3 y 50 caracteres";
const MSG_ERROR_DESCRIPCION_LONGITUD = "La descripción debe tener entre 10 y 500 caracteres si se proporciona";
const MSG_ERROR_CAMPO_BOOLEANO = "Los campos garage, enVenta y destacada deben ser booleanos";

// Validaciones
function validatePropiedad(propiedad, isUpdate = false) {
  const errors = [];

  // Validar título
  if (!isUpdate || (isUpdate && propiedad.titulo)) {
    if (!propiedad.titulo || typeof propiedad.titulo !== "string") {
      errors.push("El título es obligatorio y debe ser una cadena de texto");
    } else if (propiedad.titulo.length < 4 || propiedad.titulo.length > 20) {
      errors.push(MSG_ERROR_TITULO_LONGITUD);
    }
  }

  // Validar tipo (obligatorio)
  if (!isUpdate || (isUpdate && propiedad.tipo)) {
    if (!propiedad.tipo || typeof propiedad.tipo !== "string") {
      errors.push("El tipo de propiedad es obligatorio y debe ser una cadena de texto");
    }
  }

  // Validar habitaciones
  if (!isUpdate || (isUpdate && propiedad.habitaciones !== undefined)) {
    if (propiedad.habitaciones === undefined || isNaN(propiedad.habitaciones)) {
      errors.push("El número de habitaciones es obligatorio y debe ser un número válido");
    } else {
      const habitaciones = parseInt(propiedad.habitaciones);
      if (habitaciones < 0 || habitaciones > 10) {
        errors.push(MSG_ERROR_HABITACIONES);
      }
    }
  }

  // Validar baños
  if (!isUpdate || (isUpdate && propiedad.banos !== undefined)) {
    if (propiedad.banos === undefined || isNaN(propiedad.banos)) {
      errors.push("El número de baños es obligatorio y debe ser un número válido");
    } else {
      const banos = parseInt(propiedad.banos);
      if (banos < 0 || banos > 10) {
        errors.push(MSG_ERROR_BANOS);
      }
    }
  }

  // Validar superficie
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

  // Validar ubicación
  if (!isUpdate || (isUpdate && propiedad.ubicacion)) {
    if (!propiedad.ubicacion || typeof propiedad.ubicacion !== "string") {
      errors.push("La ubicación es obligatoria y debe ser una cadena de texto");
    } else if (propiedad.ubicacion.length < 3 || propiedad.ubicacion.length > 50) {
      errors.push(MSG_ERROR_UBICACION_LONGITUD);
    }
  }

  // Validar garage
  if (!isUpdate || (isUpdate && propiedad.garage !== undefined)) {
    if (propiedad.garage === undefined || typeof propiedad.garage !== "boolean") {
      errors.push("El campo garage es obligatorio y debe ser un booleano");
    }
  }

  // Validar enVenta
  if (!isUpdate || (isUpdate && propiedad.enVenta !== undefined)) {
    if (propiedad.enVenta === undefined || typeof propiedad.enVenta !== "boolean") {
      errors.push("El campo enVenta es obligatorio y debe ser un booleano");
    }
  }

  // Validar descripción (opcional, pero con límites si se proporciona)
  if (propiedad.descripcion && typeof propiedad.descripcion === "string") {
    if (propiedad.descripcion.length < 10 || propiedad.descripcion.length > 500) {
      errors.push(MSG_ERROR_DESCRIPCION_LONGITUD);
    }
  }

  // Validar destacada (opcional, pero debe ser booleano si se proporciona)
  if (propiedad.destacada !== undefined && typeof propiedad.destacada !== "boolean") {
    errors.push("El campo destacada debe ser un booleano si se proporciona");
  }

  return errors;
}

export async function addPropiedad(propiedad, imagenPrincipalPath, imagenesAdicionalesPaths) {
  const clientmongo = await getConnection();

  const parsedPropiedad = {
    titulo: propiedad.titulo || "",
    tipo: propiedad.tipo || "",
    habitaciones: propiedad.habitaciones ? parseInt(propiedad.habitaciones) : undefined,
    banos: propiedad.banos ? parseInt(propiedad.banos) : undefined,
    garage: propiedad.garage === "true" || propiedad.garage === true,
    superficie: propiedad.superficie ? parseInt(propiedad.superficie) : undefined,
    ubicacion: propiedad.ubicacion || "",
    enVenta: propiedad.enVenta === "true" || propiedad.enVenta === true,
    descripcion: propiedad.descripcion || "",
    destacada: propiedad.destacada === "true" || propiedad.destacada === true,
  };

  // Log para depurar los datos recibidos
  console.log("Datos recibidos en addPropiedad:", parsedPropiedad, imagenPrincipalPath, imagenesAdicionalesPaths);

  // Validar los datos
  const validationErrors = validatePropiedad(parsedPropiedad);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join("; "));
  }

  // Verificar si el título ya existe
  const propiedadExistente = await getTituloPropiedad(parsedPropiedad.titulo);
  if (propiedadExistente) {
    throw new Error(MSG_ERROR_NOMBRE_EXISTE);
  }

  // Guardar la propiedad
  return guardarPropiedad(clientmongo, parsedPropiedad, imagenPrincipalPath, imagenesAdicionalesPaths);
}

async function getTituloPropiedad(titulo) {
  const clientmongo = await getConnection();
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .findOne({ titulo });
}

function guardarPropiedad(clientmongo, propiedad, imagenPrincipalPath, imagenesAdicionalesPaths) {
  const data = {
    titulo: propiedad.titulo,
    tipo: propiedad.tipo,
    habitaciones: propiedad.habitaciones,
    banos: propiedad.banos,
    garage: propiedad.garage,
    superficie: propiedad.superficie,
    ubicacion: propiedad.ubicacion,
    enVenta: propiedad.enVenta,
    descripcion: propiedad.descripcion,
    destacada: propiedad.destacada || false,
    imagen: imagenPrincipalPath || "/propiedades/casa.png", // Imagen principal
    imagenes: imagenesAdicionalesPaths || [], // Array de imágenes adicionales
  };
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .insertOne(data);
}

// Actualizar una propiedad
export async function updatePropiedad(id, propiedad, imagenPrincipalPath, imagenesAdicionalesPaths) {
  const clientmongo = await getConnection();

  const parsedPropiedad = {
    titulo: propiedad.titulo || undefined,
    tipo: propiedad.tipo || undefined,
    habitaciones: propiedad.habitaciones ? parseInt(propiedad.habitaciones) : undefined,
    banos: propiedad.banos ? parseInt(propiedad.banos) : undefined,
    garage: propiedad.garage !== undefined ? (propiedad.garage === "true" || propiedad.garage === true) : undefined,
    superficie: propiedad.superficie ? parseInt(propiedad.superficie) : undefined,
    ubicacion: propiedad.ubicacion || undefined,
    enVenta: propiedad.enVenta !== undefined ? (propiedad.enVenta === "true" || propiedad.enVenta === true) : undefined,
    descripcion: propiedad.descripcion || undefined,
    destacada: propiedad.destacada !== undefined ? (propiedad.destacada === "true" || propiedad.destacada === true) : undefined,
  };

  // Validar los datos (solo los campos que se proporcionan)
  const validationErrors = validatePropiedad(parsedPropiedad, true);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join("; "));
  }

  // Verificar si el título ya existe (si se proporciona un nuevo título)
  if (parsedPropiedad.titulo) {
    const propiedadExistente = await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLECCTION)
      .findOne({ titulo: parsedPropiedad.titulo, _id: { $ne: new ObjectId(id) } });
    if (propiedadExistente) {
      throw new Error(MSG_ERROR_NOMBRE_EXISTE);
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
  if (parsedPropiedad.enVenta !== undefined) updateFields.enVenta = parsedPropiedad.enVenta;
  if (parsedPropiedad.descripcion !== undefined) updateFields.descripcion = parsedPropiedad.descripcion;
  if (parsedPropiedad.destacada !== undefined) updateFields.destacada = parsedPropiedad.destacada;
  if (imagenPrincipalPath) updateFields.imagen = imagenPrincipalPath;
  if (imagenesAdicionalesPaths) updateFields.imagenes = imagenesAdicionalesPaths;

  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });
}

// Obtener propiedades por filtros
export async function getPropiedadesByFilters(filtros) {
  const clientmongo = await getConnection();
  const query = {};

  if (filtros.ubicacion) {
    query.ubicacion = { $regex: filtros.ubicacion, $options: "i" };
  }
  if (filtros.enVenta) {
    const enVentaValues = filtros.enVenta.split(",").map((value) => value === "true");
    query.enVenta = { $in: enVentaValues };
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

  try {
    return await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLECCTION)
      .find(query)
      .toArray();
  } catch (error) {
    console.error("Error al obtener propiedades por filtros:", error);
    throw error;
  }
}

// Listar propiedades
export async function listarPropiedades() {
  const clientmongo = await getConnection();
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .find()
    .toArray();
}

// Obtener una propiedad
export async function getPropiedad(id) {
  const clientmongo = await getConnection();
  const propiedad = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .findOne({ _id: new ObjectId(id) });
  return propiedad;
}

// Borrar una propiedad
export async function deletePropiedad(id) {
  const clientmongo = await getConnection();
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .deleteOne({ _id: new ObjectId(id) });
}

// Obtener propiedades destacadas (máximo 3)
export async function getPropiedadesDestacadas() {
  const clientmongo = await getConnection();
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .find({ destacada: true })
    .limit(3)
    .toArray();
}

// Cambiar el estado de destacada de una propiedad
export async function cambiarPropiedadDestacada(id, destacada) {
  const clientmongo = await getConnection();

  if (typeof destacada !== "boolean") {
    throw new Error("El campo destacada debe ser un booleano");
  }

  if (destacada) {
    const destacadasCount = await clientmongo
      .db(DATABASE)
      .collection(PROPIEDADES_COLECCTION)
      .countDocuments({ destacada: true });
    if (destacadasCount >= 3) {
      throw new Error("No se pueden destacar más de 3 propiedades.");
    }
  }

  const propiedadExistente = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .findOne({ _id: new ObjectId(id) });

  if (!propiedadExistente) {
    throw new Error("Propiedad no encontrada");
  }

  const result = await clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { destacada } },
      { returnDocument: "after" }
    );

  const updatedPropiedad = result;
  return updatedPropiedad;
}

// Exportar el middleware de multer
export { upload };