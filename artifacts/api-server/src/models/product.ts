import mongoose, { Schema, type InferSchemaType } from "mongoose";

const productSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: "", maxlength: 2000 },
  category: { type: String, required: true, trim: true, maxlength: 80 },
  price: { type: Number, required: true, min: 0, max: 1_000_000_000 },
  stock: { type: Number, required: true, min: 0, max: 1_000_000_000, validate: Number.isInteger },
}, { timestamps: true, strict: "throw", collection: "catalog_products" });

productSchema.index({ createdAt: -1, _id: -1 });
productSchema.index({ category: 1, price: 1 });

export const Product = mongoose.model("CatalogProduct", productSchema);
export type ProductRecord = InferSchemaType<typeof productSchema>;

export function serializeProduct(product: ProductRecord & { _id: mongoose.Types.ObjectId }) {
  return {
    id: product._id.toString(),
    name: product.name,
    description: product.description,
    category: product.category,
    price: product.price,
    stock: product.stock,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}
