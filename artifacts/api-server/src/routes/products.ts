import { Router, type IRouter } from "express";
import type { PipelineStage } from "mongoose";
import {
  CreateProductResponse, GetProductParams, GetProductResponse,
  ListProductsResponse, UpdateProductResponse, GetCatalogSummaryResponse,
} from "@workspace/api-zod";
import { Product, serializeProduct } from "../models/product";
import { ApiError } from "../lib/errors";
import { productInput, productPatch, productQuery, escapeRegex, validateResponse } from "../lib/product-validation";
import { requireApiKey, requireDatabase, requireJson } from "../middlewares/catalog-security";

const router: IRouter = Router();

router.get("/products", requireDatabase, async (req, res): Promise<void> => {
  const query = productQuery.parse(req.query);
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const match: Record<string, unknown> = {};
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search), $options: "i" };
    match.$or = [{ name: regex }, { category: regex }];
  }
  if (query.category) match.category = { $regex: `^${escapeRegex(query.category)}$`, $options: "i" };
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    match.price = {
      ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}),
    };
  }
  const sorts: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 },
    price_asc: { price: 1, _id: 1 }, price_desc: { price: -1, _id: -1 },
    name_asc: { name: 1, _id: 1 }, stock_asc: { stock: 1, _id: 1 },
  };
  const [result] = await Product.aggregate([
    { $match: match },
    { $facet: {
      data: [{ $sort: sorts[query.sort ?? "newest"]! }, { $skip: (page - 1) * limit }, { $limit: limit }],
      count: [{ $count: "total" }],
    } },
  ]).option({ maxTimeMS: 5000 });
  const total = result.count[0]?.total ?? 0;
  const totalPages = Math.ceil(total / limit);
  res.json(validateResponse(ListProductsResponse, {
    data: result.data.map(serializeProduct),
    pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 && total > 0 },
  }));
});

router.post("/products", requireApiKey, requireJson, requireDatabase, async (req, res): Promise<void> => {
  const product = await Product.create(productInput.parse(req.body));
  res.location(`/api/products/${product.id}`).status(201).json(
    validateResponse(CreateProductResponse, serializeProduct(product.toObject())),
  );
});

router.get("/products/:id", requireDatabase, async (req, res): Promise<void> => {
  const { id } = GetProductParams.parse(req.params);
  const product = await Product.findById(id).lean().maxTimeMS(5000);
  if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found");
  res.json(validateResponse(GetProductResponse, serializeProduct(product)));
});

router.patch("/products/:id", requireApiKey, requireJson, requireDatabase, async (req, res): Promise<void> => {
  const { id } = GetProductParams.parse(req.params);
  const body = productPatch.parse(req.body);
  const product = await Product.findByIdAndUpdate(id, { $set: body }, { returnDocument: "after", runValidators: true }).lean().maxTimeMS(5000);
  if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found");
  res.json(validateResponse(UpdateProductResponse, serializeProduct(product)));
});

router.delete("/products/:id", requireApiKey, requireDatabase, async (req, res): Promise<void> => {
  const { id } = GetProductParams.parse(req.params);
  const product = await Product.findByIdAndDelete(id).maxTimeMS(5000);
  if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found");
  res.status(204).end();
});

router.get("/catalog/summary", requireDatabase, async (_req, res): Promise<void> => {
  const sums = {
    productCount: { $sum: 1 }, totalStock: { $sum: "$stock" },
    inventoryValue: { $sum: { $multiply: ["$price", "$stock"] } },
    averagePrice: { $avg: "$price" },
  };
  const pipeline: PipelineStage[] = [{ $facet: {
    totals: [{ $group: { _id: null, ...sums } }],
    categories: [
      { $group: { _id: "$category", ...sums } },
      { $sort: { productCount: -1, _id: 1 } },
    ],
  } }];
  const [result] = await Product.aggregate(pipeline).option({ maxTimeMS: 5000 });
  const totals = result.totals[0];
  const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  res.json(validateResponse(GetCatalogSummaryResponse, {
    totalProducts: totals?.productCount ?? 0,
    totalStock: totals?.totalStock ?? 0,
    inventoryValue: round(totals?.inventoryValue ?? 0),
    averagePrice: round(totals?.averagePrice ?? 0),
    categories: result.categories.map((c: { _id: string; productCount: number; totalStock: number; inventoryValue: number; averagePrice: number }) => ({
      category: c._id, productCount: c.productCount, totalStock: c.totalStock,
      inventoryValue: round(c.inventoryValue), averagePrice: round(c.averagePrice),
    })),
  }));
});

export default router;
