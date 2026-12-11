import { db } from '../../prisma/db'
import { ai } from '../../shared/lib/gemini'
import { chunkingService } from './chunkingService'
import { documentsRepo } from './documents.repo'
import type { AskDocumentsInput, CreateDocumentInput } from './documents.schema'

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

  ask: async (data: AskDocumentsInput) => {
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: data.query,
      config: {
        taskType: 'RETRIEVAL_QUERY',
        outputDimensionality: 768,
      },
    })

    const queryVector = res.embeddings?.[0]?.values

    if (!queryVector?.length) {
      throw new Error('Failed to generate query embedding')
    }

    const chunks = await documentsRepo.findChunksByVector(queryVector)

    const context = chunks
      .map((chunk, i) => `[Source ${i + 1}]\n${chunk.content}`)
      .join('\n\n---\n\n')

    const systemInstruction = `You are an AI assistant that answers user questions strictly based on the provided document context.
          Rules:
          - Use only facts from the "Context" section. Do not make up or assume information.
          - If the context does not contain enough information to answer the question, state clearly: "I could not find information to answer this question in the provided documents."
          - Answer clearly, concisely, and in the same language as the user's question.`

    const prompt = `Context:
      ${context}

      User question:
      ${data.query}`
    
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction,
      },
    })
    const answer = response.text

    return answer
  },
}
