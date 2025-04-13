import "dotenv/config";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB;
const client = new MongoClient(uri, {
  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 10000,
});

let instance = null;

export default async function getConnection() {
  if (instance == null) {
    try {
      instance = await client.connect();
      console.log("Conexión a MongoDB establecida con éxito");
    } catch (error) {
      console.error("Error al conectar a MongoDB:", error.message);
      throw new Error("No se pudo establecer conexión con la base de datos");
    }
  }
  return instance;
}

export async function closeConnection() {
  if (instance) {
    await client.close();
    instance = null;
    console.log("Conexión a MongoDB cerrada");
  }
}

process.on("SIGINT", async () => {
  await closeConnection();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await closeConnection();
  process.exit(0);
});