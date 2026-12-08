import type { CreateInput } from '@prisma/orm-postgres/orm-client';
import type { Contract } from '../../prisma/contract.d';
import { db } from '../../prisma/db';
import type { CreateDocumentInput } from './documents.schema';

export type DbClient = Pick<typeof db, 'orm'>;
export type CreateDocumentChunkInput = CreateInput<Contract, 'DocumentChunk'>;

export const documentsRepo = {
  create(data: CreateDocumentInput, client: DbClient = db) {
    return client.orm.public.Document.create({
      title: data.title,
      content: data.content,
      description: data.description ?? null,
      type: data.type ?? 'document',
      source: data.source ?? null,
      sourceUrl: data.sourceUrl ?? null,
    });
  },

  createChunks(chunks: readonly CreateDocumentChunkInput[], client: DbClient = db) {
    return client.orm.public.DocumentChunk.createAll(chunks);
  },
};
