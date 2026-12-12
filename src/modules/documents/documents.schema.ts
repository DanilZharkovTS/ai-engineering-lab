import { z } from "zod";

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  content: z.string().trim().min(1, "Content is required"),
  description: z.string().trim().min(1).optional(),
  type: z.string().trim().min(1).optional(),
  source: z.string().trim().min(1).optional(),
  sourceUrl: z.string().url("Invalid sourceUrl").optional(),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export const askDocumentsSchema = z.object({
  query: z.string().trim().min(1, "Query is required"),
});

export type AskDocumentsInput = z.infer<typeof askDocumentsSchema>;

export const documentFiltersSchema = z.object({
  query: z.string().trim().min(1).optional(),
  type: z.string().trim().min(1).optional(),
  source: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
  createdAfter: z.coerce.date().optional(),
  createdBefore: z.coerce.date().optional(),
});

export const searchDocumentsInputSchema = documentFiltersSchema.extend({
  sortBy: z.enum(["createdAt", "updatedAt", "title"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
  limit: z.number().int().min(1).max(20).default(10),
});

export type SearchDocumentsInput = z.infer<typeof searchDocumentsInputSchema>;

export const getDocumentInputSchema = z.object({
  id: z.string().uuid("Document id must be a valid UUID"),
});

export type GetDocumentInput = z.infer<typeof getDocumentInputSchema>;

export const aggregateDocumentsInputSchema = z
  .object({
    operation: z.enum(["count", "min", "max", "avg"]),
    field: z.enum(["createdAt", "updatedAt", "title"]).optional(),
    filters: documentFiltersSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.operation === "avg") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Operation "avg" is not supported because Document has no numeric fields',
        path: ["operation"],
      });
    }
    if ((data.operation === "min" || data.operation === "max") && !data.field) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Field is required for "${data.operation}" operation`,
        path: ["field"],
      });
    }
  });

export type AggregateDocumentsInput = z.infer<
  typeof aggregateDocumentsInputSchema
>;

export const searchContentInputSchema = z.object({
  query: z.string().trim().min(1, "Search query is required"),
  limit: z.number().int().min(1).max(10).default(5),
});

export type SearchContentInput = z.infer<typeof searchContentInputSchema>;
