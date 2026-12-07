import { db } from '../../prisma/db';
import type { CreateDocumentInput } from './documents.schema';

export const documentsRepo = {
  create(data: CreateDocumentInput) {
    return db.orm.public.Document.create({
      title: data.title,
      content: data.content,
      description: data.description ?? null,
      type: data.type ?? 'document',
      source: data.source ?? null,
      sourceUrl: data.sourceUrl ?? null,
    });
  },
};
