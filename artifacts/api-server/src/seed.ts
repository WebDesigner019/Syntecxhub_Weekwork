import mongoose from "mongoose";
import { connectMongo } from "./lib/mongo";
import { Product } from "./models/product";
import { logger } from "./lib/logger";

// Fictional demo inventory; only adds missing name/category pairs.
// Does not clear collections or overwrite existing product fields.
const samples = [
  { name: "Studio Wireless Headphones", category: "Electronics", price: 89.99, stock: 24, description: "Over-ear wireless headphones with a foldable frame." },
  { name: "Compact Mechanical Keyboard", category: "Electronics", price: 69.5, stock: 18, description: "Compact keyboard with tactile switches and USB-C connectivity." },
  { name: "Portable Bluetooth Speaker", category: "Electronics", price: 45, stock: 32, description: "Rechargeable speaker for a desk or day trip." },
  { name: "Everyday Canvas Backpack", category: "Accessories", price: 39.99, stock: 40, description: "Lightweight canvas backpack with a padded laptop pocket." },
  { name: "Insulated Travel Bottle", category: "Accessories", price: 24, stock: 65, description: "Reusable stainless-steel bottle with a leak-resistant lid." },
  { name: "Laptop Sleeve", category: "Accessories", price: 19.5, stock: 0, description: "Padded sleeve designed for a 14-inch laptop." },
  { name: "Ceramic Pour-over Set", category: "Home", price: 34.99, stock: 15, description: "Ceramic coffee dripper with a matching serving mug." },
  { name: "Adjustable Desk Lamp", category: "Home", price: 49, stock: 22, description: "LED task lamp with adjustable brightness." },
  { name: "Cotton Throw Blanket", category: "Home", price: 42, stock: 12, description: "Soft woven cotton blanket for everyday use." },
  { name: "Dotted Notebook", category: "Stationery", price: 12.99, stock: 100, description: "Hardcover notebook with dotted pages for notes and sketches." },
  { name: "Fine-tip Pen Set", category: "Stationery", price: 8.5, stock: 80, description: "Six fine-tip pens for precise everyday writing." },
  { name: "Weekly Desk Planner", category: "Stationery", price: 15, stock: 45, description: "Undated planner with space for weekly priorities." },
];

try {
  await connectMongo();
  let added = 0;
  for (const sample of samples) {
    const result = await Product.updateOne(
      { name: sample.name, category: sample.category },
      { $setOnInsert: { ...sample, createdAt: new Date(), updatedAt: new Date() } },
      { upsert: true, timestamps: false, runValidators: true },
    );
    if (result.upsertedCount) {
      added += 1;
    }
  }
  logger.info({ added }, "Demo seed finished; existing products were preserved");
} catch {
  logger.error("Seed failed. Check MongoDB connection and database-user permissions. No existing products were deleted.");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
