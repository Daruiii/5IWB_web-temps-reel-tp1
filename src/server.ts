import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { seedIfEmpty } from "./db";
import { HttpError } from "./http-error";
import { resumeDeliveries } from "./orders";
import { apiRouter } from "./routes";

const PORT = Number(process.env.PORT ?? 3000);

function handleError(error: unknown, _request: Request, response: Response, _next: NextFunction): void {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof SyntaxError) {
    response.status(400).json({ error: "Corps JSON invalide" });
    return;
  }
  console.error(error);
  response.status(500).json({ error: "Erreur interne" });
}

async function start(): Promise<void> {
  await seedIfEmpty();
  await resumeDeliveries();

  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, "..", "public")));
  app.use("/api", apiRouter);
  app.use(handleError);

  app.listen(PORT, () => console.log(`Boutique disponible sur http://localhost:${PORT}`));
}

start().catch((error: unknown) => {
  console.error("Démarrage impossible", error);
  process.exit(1);
});
