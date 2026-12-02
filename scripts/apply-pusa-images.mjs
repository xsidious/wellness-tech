/**
 * Set imageUrl on PrescribeUSA products to the mirrored real portal photos.
 * Update only. data/pusa-products.json (sku, sheetId) + data/pusa-images.json (sheetId -> path).
 *
 * Usage: node scripts/apply-pusa-images.mjs          (dry run)
 *        node scripts/apply-pusa-images.mjs --apply  (write)
 */
import { readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

const rows = JSON.parse(readFileSync("data/pusa-products.json", "utf8")).products;
const images = JSON.parse(readFileSync("data/pusa-images.json", "utf8"));

async function main() {
  const pusaInDb = await prisma.product.count({ where: { sku: { startsWith: "PUSA-" } } });
  let withImage = 0;
  let matched = 0;
  let notInDb = 0;
  let changed = 0;
  for (const row of rows) {
    const img = images[row.sheetId];
    if (!img) continue;
    withImage += 1;
    const sku = String(row.sku || "").trim();
    const product = await prisma.product.findUnique({ where: { sku }, select: { id: true, imageUrl: true } });
    if (!product) {
      notInDb += 1;
      continue;
    }
    matched += 1;
    if (product.imageUrl === img) continue;
    if (apply) await prisma.product.update({ where: { id: product.id }, data: { imageUrl: img } });
    changed += 1;
  }
  console.log(
    `${apply ? "APPLY" : "DRY RUN"}: pusaProductsInDb=${pusaInDb} rowsWithPortalImage=${withImage} matched=${matched} ${apply ? "updated" : "wouldUpdate"}=${changed} notInDb=${notInDb}`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
