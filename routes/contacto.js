import express from "express";
import rateLimit from "express-rate-limit";
import { Resend } from "resend";
import { saveContact } from "../data/contacto.js";

const router = express.Router();
const resend = new Resend(process.env.RESEND_API_KEY);

const contactLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: { message: "Demasiados mensajes enviados, intente de nuevo en 10 minutos" },
  standardHeaders: true,
  legacyHeaders: false,
});

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

router.post("/", contactLimiter, async (req, res) => {
  const { name, email, telefono, message } = req.body;

  const errors = [];

  if (!name || typeof name !== "string") {
    errors.push("El nombre es obligatorio y debe ser una cadena de texto");
  } else if (name.length < 2 || name.length > 50) {
    errors.push("El nombre debe tener entre 2 y 50 caracteres");
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== "string") {
    errors.push("El correo electrónico es obligatorio y debe ser una cadena de texto");
  } else if (!emailRegex.test(email)) {
    errors.push("El correo electrónico no tiene un formato válido");
  }

  const telefonoRegex = /^\+?[1-9]\d{7,14}$/;
  if (!telefono || typeof telefono !== "string") {
    errors.push("El teléfono es obligatorio y debe ser una cadena de texto");
  } else if (!telefonoRegex.test(telefono)) {
    errors.push("El teléfono debe tener entre 8 y 15 dígitos y puede incluir un prefijo como '+54'");
  }

  if (!message || typeof message !== "string") {
    errors.push("El mensaje es obligatorio y debe ser una cadena de texto");
  } else if (message.length < 5 || message.length > 500) {
    errors.push("El mensaje debe tener entre 5 y 500 caracteres");
  }

  if (errors.length > 0) {
    return res.status(400).json({ message: errors.join("; ") });
  }

  try {
    await saveContact({ name, email, telefono, message });

    if (!process.env.RESEND_API_KEY) {
      throw new Error("Falta configurar RESEND_API_KEY");
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeTelefono = escapeHtml(telefono);
    const safeMessage = escapeHtml(message);

    const { error: sendError } = await resend.emails.send({
      from: process.env.EMAIL_SENDER || "Inmobiliaria Folino <no-reply@fiorejfolinopropiedades.ar>",
      to: [process.env.EMAIL_RECEIVER],
      subject: `Nuevo mensaje de ${safeName}`,
      text: `Nombre: ${name}\nCorreo: ${email}\nTeléfono: ${telefono}\nMensaje: ${message}`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2c3e50;">Nuevo mensaje desde el formulario de Inmobiliaria Folino</h2>
          <p><strong>Nombre:</strong> ${safeName}</p>
          <p><strong>Correo:</strong> ${safeEmail}</p>
          <p><strong>Teléfono:</strong> ${safeTelefono}</p>
          <p><strong>Mensaje:</strong><br/>${safeMessage}</p>
          <hr style="border: 0; border-top: 1px solid #ddd;" />
          <p style="font-size: 12px; color: #888;">
            Este mensaje fue enviado desde el formulario de Inmobiliaria Folino.
          </p>
        </div>
      `,
    });

    if (sendError) {
      throw new Error(sendError.message || "No se pudo enviar el correo");
    }

    return res.status(200).json({ message: "Mensaje enviado con éxito" });
  } catch (error) {
    console.error("Error al procesar el contacto:", {
      message: error?.message,
      code: error?.code,
    });
    return res.status(500).json({ message: "Error al procesar el contacto" });
  }
});

export default router;
