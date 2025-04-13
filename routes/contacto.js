import express from "express";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

console.log("Usuario:", process.env.EMAIL_USER);
console.log("Contraseña:", process.env.EMAIL_PASS ? "Definida" : "No definida");

dotenv.config();
const router = express.Router();

router.post("/", async (req, res) => {
  const { name, email, telefono, message } = req.body;

  console.log("Datos recibidos en el backend:", req.body);

  // Validaciones
  const errors = [];

  // Validar nombre
  if (!name || typeof name !== "string") {
    errors.push("El nombre es obligatorio y debe ser una cadena de texto");
  } else if (name.length < 2 || name.length > 50) {
    errors.push("El nombre debe tener entre 2 y 50 caracteres");
  }

  // Validar email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== "string") {
    errors.push("El correo electrónico es obligatorio y debe ser una cadena de texto");
  } else if (!emailRegex.test(email)) {
    errors.push("El correo electrónico no tiene un formato válido");
  }

  // Validar teléfono
  const telefonoRegex = /^\+?[1-9]\d{6,14}$/;
  if (!telefono || typeof telefono !== "string") {
    errors.push("El teléfono es obligatorio y debe ser una cadena de texto");
  } else if (!telefonoRegex.test(telefono)) {
    errors.push("El teléfono debe tener entre 7 y 15 dígitos y puede incluir un prefijo como '+54'");
  }

  // Validar mensaje
  if (!message || typeof message !== "string") {
    errors.push("El mensaje es obligatorio y debe ser una cadena de texto");
  } else if (message.length < 10 || message.length > 500) {
    errors.push("El mensaje debe tener entre 10 y 500 caracteres");
  }

  // Si hay errores, devolverlos
  if (errors.length > 0) {
    return res.status(400).json({ message: errors.join("; ") });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: `"Inmobiliaria XYZ" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_RECEIVER,
      subject: `Nuevo mensaje de ${name}`,
      text: `Nombre: ${name}\nCorreo: ${email}\nTeléfono: ${telefono}\nMensaje: ${message}`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2c3e50;">Nuevo mensaje desde el formulario de Inmobiliaria XYZ</h2>
          <p><strong>Nombre:</strong> ${name}</p>
          <p><strong>Correo:</strong> ${email}</p>
          <p><strong>Teléfono:</strong> ${telefono}</p>
          <p><strong>Mensaje:</strong><br/>${message}</p>
          <hr style="border: 0; border-top: 1px solid #ddd;" />
          <p style="font-size: 12px; color: #888;">
            Este mensaje fue enviado desde el formulario de Inmobiliaria XYZ.
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    return res.status(200).json({ message: "Mensaje enviado con éxito" });
  } catch (error) {
    console.error("Error al enviar el correo:", error);
    return res.status(500).json({ message: "Error al enviar el correo" });
  }
});

export default router;