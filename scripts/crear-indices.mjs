// Crea los índices de MongoDB. Idempotente: correr con `npm run indices`.
// No corre al arrancar el server a propósito — es una operación de una sola vez.
import "dotenv/config";
import getConnection, { closeConnection } from "../data/connection.js";

const client = await getConnection();
const db = client.db(process.env.DATABASE);

const indices = [
  [process.env.PROPIEDADES_COLECCTION, { tipoOperacion: 1, precioDOL: 1 }, {}],
  [process.env.PROPIEDADES_COLECCTION, { tipoOperacion: 1, precioARG: 1 }, {}],
  [process.env.PROPIEDADES_COLECCTION, { destacada: 1 }, {}],
  [process.env.PROPIEDADES_COLECCTION, { titulo: 1 }, { unique: true }],
  [process.env.USERS_COLECCTION, { email: 1 }, { unique: true }],
];

for (const [coleccion, claves, opciones] of indices) {
  const etiqueta = `${coleccion} ${JSON.stringify(claves)}${opciones.unique ? " (unique)" : ""}`;
  try {
    const nombre = await db.collection(coleccion).createIndex(claves, opciones);
    console.log(`OK   ${etiqueta} -> ${nombre}`);
  } catch (error) {
    // Un unique falla si ya hay duplicados: hay que limpiarlos a mano primero.
    console.error(`FALLO ${etiqueta}: ${error.message}`);
  }
}

await closeConnection();
