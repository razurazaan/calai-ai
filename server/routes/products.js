import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { wrap } from "../utils/wrap.js";

const router = Router();
router.use(requireAuth);
const barcodeLookupLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyOf: (req) => `barcode:${req.userId}`,
  message: "Too many barcode lookups. Please wait a minute and try again.",
});

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

const rounded = (value) => (value === null ? null : Math.round(value * 10) / 10);

router.get(
  "/barcode/:code",
  barcodeLookupLimiter,
  wrap(async (req, res) => {
    const { code } = req.params;
    if (!/^\d{8,14}$/.test(code)) return res.status(400).json({ message: "Enter a valid product barcode" });

    const url = new URL(`https://world.openfoodfacts.org/api/v2/product/${code}.json`);
    url.searchParams.set(
      "fields",
      "status,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments"
    );

    let response;
    try {
      response = await fetch(url, {
        headers: { "User-Agent": "CalSnap/1.0 (nutrition lookup)" },
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      return res.status(502).json({ message: "The product database is unavailable. Please try again." });
    }
    if (!response.ok) return res.status(502).json({ message: "The product database returned an error." });

    let data;
    try {
      data = await response.json();
    } catch {
      return res.status(502).json({ message: "The product database returned an invalid response." });
    }
    if (data.status !== 1 || !data.product)
      return res.status(404).json({ message: "Product not found. You can enter the food manually instead." });

    const product = data.product;
    const nutrition = product.nutriments || {};
    const keys = ["energy-kcal", "proteins", "carbohydrates", "fat"];
    const servingValues = keys.map((key) => numberOrNull(nutrition[`${key}_serving`]));
    const hasServingValues = servingValues.every((value) => value !== null);
    const energyKcal = numberOrNull(nutrition["energy-kcal_100g"]);
    const energyKj = numberOrNull(nutrition.energy_100g);
    const per100g = [
      energyKcal ?? (energyKj === null ? null : energyKj / 4.184),
      numberOrNull(nutrition.proteins_100g),
      numberOrNull(nutrition.carbohydrates_100g),
      numberOrNull(nutrition.fat_100g),
    ];
    const values = hasServingValues ? servingValues : per100g;
    if (values.some((value) => value === null))
      return res.status(422).json({ message: "This product has incomplete nutrition data. Enter it manually instead." });

    const servingQuantity = numberOrNull(product.serving_quantity);
    const servingGrams =
      (servingQuantity && servingQuantity > 0 ? servingQuantity : null) ??
      (Number(String(product.serving_size || "").match(/(\d+(?:[.,]\d+)?)\s*g/i)?.[1]?.replace(",", ".")) || undefined);
    const name = String(product.product_name_en || product.product_name || "").trim();
    const brand = String(product.brands || "").split(",")[0].trim();
    if (!name) return res.status(422).json({ message: "This product has no name in the product database." });

    res.json({
      name: brand ? `${name} · ${brand}` : name,
      calories: rounded(values[0]),
      protein: rounded(values[1]),
      carbs: rounded(values[2]),
      fat: rounded(values[3]),
      portionGrams: hasServingValues ? servingGrams : 100,
      nutritionBasis: hasServingValues ? "serving" : "100 g",
      quantity: product.serving_size || "",
    });
  })
);

export default router;
