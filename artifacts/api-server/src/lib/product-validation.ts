import { z } from "zod/v4";
import { CreateProductBody, ListProductsQueryParams } from "@workspace/api-zod";

export const productInput = CreateProductBody.extend({
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(80),
  price: z.number().finite().min(0).max(1_000_000_000).refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.0001,
    "Price must have at most two decimal places",
  ),
}).strict();

export const productPatch = productInput.partial().refine(
  (body) => Object.keys(body).length > 0, "Provide at least one product field",
);

// Validate strings before generated coercion so repeated parameters, arrays,
// and nested objects cannot turn into valid-looking search strings.
const rawQuery = z.object({
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  page: z.string().regex(/^[1-9]\d*$/, "Page must be a positive integer").optional(),
  limit: z.string().regex(/^[1-9]\d*$/, "Limit must be a positive integer").optional(),
  sort: z.string().optional(),
  minPrice: z.string().regex(/^\d+(\.\d+)?$/, "Enter a nonnegative price").optional(),
  maxPrice: z.string().regex(/^\d+(\.\d+)?$/, "Enter a nonnegative price").optional(),
}).strict();

export const productQuery = rawQuery.transform((query) => ListProductsQueryParams.parse(query)).refine(
  (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
  { message: "minPrice must not exceed maxPrice", path: ["minPrice"] },
);

export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function validateResponse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error("Response contract violation");
  return result.data;
}
