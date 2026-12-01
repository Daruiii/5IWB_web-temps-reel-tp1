import path from "node:path";
import express from "express";

const PORT = Number(process.env.PORT ?? 3000);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.listen(PORT, () => console.log(`Boutique disponible sur http://localhost:${PORT}`));
