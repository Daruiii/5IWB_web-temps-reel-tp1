import path from "node:path";
import express from "express";
import { seedIfEmpty } from "./db";

const PORT = Number(process.env.PORT ?? 3000);

async function start(): Promise<void> {
  await seedIfEmpty();

  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, "..", "public")));

  app.listen(PORT, () => console.log(`Boutique disponible sur http://localhost:${PORT}`));
}

start().catch((error: unknown) => {
  console.error("Démarrage impossible", error);
  process.exit(1);
});
