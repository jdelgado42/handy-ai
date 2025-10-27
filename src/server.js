// ===========================
// Handy AI Repair - Backend
// ===========================

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fetch from "node-fetch";
import OpenAI from "openai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// ✅ Diagnóstico principal
app.post("/api/diagnose", async (req, res) => {
  const { description, imageBase64, zip } = req.body;

  try {
    let prompt = `Eres Handy AI, un experto en reparación del hogar y mantenimiento industrial.
El usuario describe un problema y tú devuelves un JSON con esta estructura:

{
  "diagnostico": "",
  "categoria_sugerida": "",
  "pasos": [],
  "materiales": [],
  "herramientas": [],
  "tiempo_estimado_horas": "",
  "costos_estimados": {"bajo":0,"medio":0,"alto":0},
  "tarifa_profesional_estimada": "",
  "sugerencias_compra": []
}

Descripción del problema: ${description || "N/A"}
Código postal: ${zip || "N/A"}
Analiza y responde solo el JSON.`;

    // Si hay imagen, se envía para análisis visual
    let imageInput = [];
    if (imageBase64) {
      imageInput = [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: imageBase64 }
          ]
        }
      ];
    } else {
      imageInput = [{ role: "user", content: prompt }];
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: imageInput,
      temperature: 0.7
    });

    const responseText = completion.choices[0].message.content;
    const cleaned = responseText.replace(/```json|```/g, "").trim();
    const json = JSON.parse(cleaned);

    res.json({ ok: true, result: json });
  } catch (err) {
    console.error(err);
    res.json({ ok: false, error: "Error procesando diagnóstico." });
  }
});

// ✅ Búsqueda de profesionales usando Google Places API
app.get("/api/pros", async (req, res) => {
  try {
    const { lat, lng, category = "handyman" } = req.query;
    const key = process.env.GOOGLE_PLACES_API_KEY;
    const radius = 10000; // 10 km
    const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${radius}&keyword=${category}&key=${key}`;

    const r = await fetch(url);
    const d = await r.json();

    const providers = (d.results || []).map(p => ({
      id: p.place_id,
      name: p.name,
      rating: p.rating,
      reviews: p.user_ratings_total,
      address: p.vicinity,
      mapUrl: `https://www.google.com/maps/place/?q=place_id:${p.place_id}`,
      open_now: p.opening_hours?.open_now ?? null,
      phone: p.formatted_phone_number || null,
      website: p.website || null
    }));

    res.json({ ok: true, providers });
  } catch (err) {
    console.error(err);
    res.json({ ok: false, error: "Error buscando profesionales cercanos." });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log(`✅ Handy AI API escuchando en http://localhost:${process.env.PORT || 3000}`);
});