import winston from "winston";

const logger = winston.createLogger({
  level: "info",
  format: winston.format.json(),
  // Consola siempre: es lo único que capturan los logs de Render.
  transports: [new winston.transports.Console({ format: winston.format.simple() })],
});

// Los archivos solo sirven en local: el disco de Render es efímero.
if (process.env.NODE_ENV !== "production") {
  logger.add(new winston.transports.File({ filename: "error.log", level: "error" }));
  logger.add(new winston.transports.File({ filename: "combined.log" }));
}

export default logger;
