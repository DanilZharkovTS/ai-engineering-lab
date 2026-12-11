import { z } from 'zod';

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  content: z.string().trim().min(1, 'Content is required'),
  description: z.string().trim().min(1).optional(),
  type: z.string().trim().min(1).optional(),
  source: z.string().trim().min(1).optional(),
  sourceUrl: z.string().url('Invalid sourceUrl').optional(),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export const askDocumentsSchema = z.object({
  query: z.string().trim().min(1, 'Query is required'),
});

export type AskDocumentsInput = z.infer<typeof askDocumentsSchema>;
