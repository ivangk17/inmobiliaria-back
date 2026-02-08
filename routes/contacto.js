import express from "express";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { saveContact } from "../data/contacto.js";

dotenv.config();
const router = express.Router();

router.post("/", async (req, res) => {
  const { name, email, telefono, message } = req.body;

  console.log("Datos recibidos en el backend:", req.body);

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
    // Guardar el contacto en la base de datos
    await saveContact({ name, email, telefono, message });

    const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    const secureFlag = process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === "true"
      : smtpPort === 465;
    const requireTLSFlag = process.env.SMTP_REQUIRE_TLS
      ? process.env.SMTP_REQUIRE_TLS === "true"
      : !secureFlag;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: secureFlag,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      connectionTimeout: Number(process.env.SMTP_CONNECTION_TIMEOUT || 10000),
      socketTimeout: Number(process.env.SMTP_SOCKET_TIMEOUT || 10000),
      greetingTimeout: Number(process.env.SMTP_GREETING_TIMEOUT || 10000),
      family: process.env.SMTP_FAMILY ? Number(process.env.SMTP_FAMILY) : 4,
      requireTLS: requireTLSFlag,
    });

    await transporter.verify();

    const mailOptions = {
      from: `"Inmobiliaria Folino" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_RECEIVER,
      subject: `Nuevo mensaje de ${name}`,
      text: `Nombre: ${name}\nCorreo: ${email}\nTeléfono: ${telefono}\nMensaje: ${message}`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2c3e50;">Nuevo mensaje desde el formulario de Inmobiliaria Folino</h2>
          <p><strong>Nombre:</strong> ${name}</p>
          <p><strong>Correo:</strong> ${email}</p>
          <p><strong>Teléfono:</strong> ${telefono}</p>
          <p><strong>Mensaje:</strong><br/>${message}</p>
          <hr style="border: 0; border-top: 1px solid #ddd;" />
          <p style="font-size: 12px; color: #888;">
            Este mensaje fue enviado desde el formulario de Inmobiliaria Folino.
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    return res.status(200).json({ message: "Mensaje enviado con éxito" });
  } catch (error) {
    console.error("Error al procesar el contacto:", {
      message: error?.message,
      code: error?.code,
      command: error?.command,
      response: error?.response,
    });
    return res.status(500).json({ message: "Error al procesar el contacto" });
  }
});

export default router;