import getConnection from "./connection.js";

const DATABASE = process.env.DATABASE;
const CONTACTOS_COLECCTION = "contactos";

export async function saveContact(contact) {
  const clientmongo = await getConnection();

  const data = {
    name: contact.name,
    email: contact.email,
    telefono: contact.telefono,
    message: contact.message,
    createdAt: new Date(),
  };

  return clientmongo
    .db(DATABASE)
    .collection(CONTACTOS_COLECCTION)
    .insertOne(data);
}