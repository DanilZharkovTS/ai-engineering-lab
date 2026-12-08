import { db } from '../../prisma/db'
import { ai } from '../../shared/lib/gemini'
import { chunkingService } from './chunkingService'
import { documentsRepo } from './documents.repo'
import type { CreateDocumentInput } from './documents.schema'

export const documentsService = {
  create: async (data: CreateDocumentInput) => {
    const sections = [
      {
        type: 'title',
        content: data.title,
      },
      {
        type: 'description',
        content: data.description,
      },
      {
        type: 'content',
        content: data.content,
      },
    ].filter((section) => section.content?.trim())

    const chunks = chunkingService.split(sections)

    const embeddings =
      chunks.length > 0
        ? ((
            await ai.models.embedContent({
              model: 'gemini-embedding-001',
              contents: chunks,
              config: {
                outputDimensionality: 768,
              },
            })
          ).embeddings ?? [])
        : []

    return db.transaction(async (tx) => {
      const document = await documentsRepo.create(data, tx)

      if (chunks.length > 0) {
        const chunksWithVector = chunks.map((content, index) => ({
          documentId: document.id,
          content,
          chunkIndex: index,
          embedding: embeddings[index]?.values ?? null,
          metadata: null,
        }))

        await documentsRepo.createChunks(chunksWithVector, tx)
      }

      return document
    })
  },
}
