import { ObjectId } from "mongodb";
import getConnection from "./connection.js";

const DATABASE = process.env.DATABASE;
const PROPIEDADES_COLECCTION = process.env.PROPIEDADES_COLECCTION;
// Mensajes
const MSG_ERROR_NOMBRE_EXISTE = "El nombre de la propiedad ya existe";
const MSG_ERROR_CAMPOS_OBLIGATORIOS = "Todos los campos son obligatorios";

// Agregar una propiedad
export async function addPropiedad(propiedad) {
  const clientmongo = await getConnection();

  // Validar que no haya campos vacíos
  if (
    !propiedad.titulo ||
    !propiedad.tipo ||
    propiedad.habitaciones === undefined ||
    propiedad.baños === undefined ||
    propiedad.garage === undefined ||
    propiedad.superficie === undefined ||
    !propiedad.ubicacion ||
    propiedad.enVenta === undefined
  ) {
    throw new Error(MSG_ERROR_CAMPOS_OBLIGATORIOS);
  }

  // Verificar si el título ya existe
  const propiedadExistente = await getTituloPropiedad(propiedad.titulo);
  if (propiedadExistente) {
    throw new Error(MSG_ERROR_NOMBRE_EXISTE);
  }

  // Guardar la propiedad
  return guardarPropiedad(clientmongo, propiedad);
}

async function getTituloPropiedad(titulo) {
  const clientmongo = await getConnection();
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .findOne({ titulo });
}

function guardarPropiedad(clientmongo, propiedad) {
  const data = {
    titulo: propiedad.titulo,
    tipo: propiedad.tipo,
    habitaciones: propiedad.habitaciones,
    baños: propiedad.baños,
    garage: propiedad.garage,
    superficie: propiedad.superficie,
    ubicacion: propiedad.ubicacion,
    enVenta: propiedad.enVenta,
    descripcion: propiedad.descripcion,
  };
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .insertOne(data);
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


// Actualizar una propiedad
export async function updatePropiedad(id, propiedad) {
  const clientmongo = await getConnection();
  const updateFields = {};

  if (propiedad.titulo) updateFields.titulo = propiedad.titulo;
  if (propiedad.tipo) updateFields.tipo = propiedad.tipo;
  if (propiedad.habitaciones) updateFields.habitaciones = propiedad.habitaciones;
  if (propiedad.baños) updateFields.baños = propiedad.baños;
  if (propiedad.garage) updateFields.garage = propiedad.garage;
  if (propiedad.superficie) updateFields.superficie = propiedad.superficie;
  if (propiedad.ubicacion) updateFields.ubicacion = propiedad.ubicacion;
  if (propiedad.enVenta) updateFields.enVenta = propiedad.enVenta;
  if (propiedad.descripcion) updateFields.descripcion = propiedad.descripcion;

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
    const habitaciones = filtros.habitaciones.split(",").map((h) => parseInt(h));
    query.habitaciones = { $in: habitaciones };
  }
  
  if (filtros.baños) {
    query.baños = parseInt(filtros.baños);
  }
  if (filtros.garage) {
    query.garage = filtros.garage === "true";
  }
  if (filtros.superficieMin || filtros.superficieMax) {
    query.superficie = {};
    if (filtros.superficieMin) {
      query.superficie.$gte = parseInt(filtros.superficieMin);
    }
    if (filtros.superficieMax) {
      query.superficie.$lte = parseInt(filtros.superficieMax);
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


// Borrar una propiedad
export async function deletePropiedad(id) {
  const clientmongo = await getConnection();
  return clientmongo
    .db(DATABASE)
    .collection(PROPIEDADES_COLECCTION)
    .deleteOne({ _id: ObjectId(id) });
}