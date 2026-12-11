import type { Vector } from '@prisma/orm-extension-pgvector/codec-types'
import type { CreateInput } from '@prisma/orm-postgres/orm-client'
import type { Contract } from '../../prisma/contract.d'
import { db } from '../../prisma/db'
import type { CreateDocumentInput } from './documents.schema'

export type DbClient = Pick<typeof db, 'orm'>
export type CreateDocumentChunkInput = CreateInput<Contract, 'DocumentChunk'>

export const documentsRepo = {
  create(data: CreateDocumentInput, client: DbClient = db) {
    return client.orm.public.Document.create({
      title: data.title,
      content: data.content,
      description: data.description ?? null,
      type: data.type ?? 'document',
      source: data.source ?? null,
      sourceUrl: data.sourceUrl ?? null,
    })
  },

  createChunks(
    chunks: readonly CreateDocumentChunkInput[],
    client: DbClient = db
  ) {
    return client.orm.public.DocumentChunk.createAll(chunks)
  },
  findChunksByVector: async (vector: Vector<768>) => {
    const plan = db.sql.public.DocumentChunk.select('id', 'content')
      .select('distance', (f, fns) => fns.cosineDistance(f.embedding, vector))
      .orderBy((f, fns) => fns.cosineDistance(f.embedding, vector), {
        direction: 'asc',
      })
      .limit(10)
      .build()

    const results = await db.runtime().query(plan)

    return results
  },
}
