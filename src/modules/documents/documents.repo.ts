import { db } from '../../prisma/db';

export interface CreateDocumentInput {
  title: string;
  content: string;
  description?: string;
  type?: string;
  source?: string;
  sourceUrl?: string;
}

export const documentsRepo = {
  findAll() {
    return db.orm.public.Document.all();
  },

  findById(id: string) {
    return db.orm.public.Document.where({ id }).first();
  },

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

  remove(id: string) {
    return db.orm.public.Document.where({ id }).delete();
  },
};
