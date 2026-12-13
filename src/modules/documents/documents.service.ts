import { db } from "../../prisma/db";
import { ai } from "../../shared/lib/gemini";
import { chunkingService } from "./chunkingService";
import { documentsRepo } from "./documents.repo";
import type {
  AskDocumentsInput,
  CreateDocumentInput,
} from "./documents.schema";
import { documentToolDeclarations } from "./documents.tool-declarations";
import { executeToolCall, type ToolExecutionResult } from "./documents.tools";

const MODEL_NAME = "gemini-3.5-flash-lite";
const MAX_TOOL_CALLS = 5;

const PLANNER_SYSTEM_INSTRUCTION = `You are an AI assistant that helps users query and understand a document knowledge base.
Analyze the user's request and decide which backend tools (if any) are needed to answer it accurately.

Available capabilities:
- searchDocuments: filter, search by substring, and sort documents by metadata (type, source, isActive, dates).
- getDocument: fetch a single document by its UUID.
- aggregateDocuments: compute database-level counts, min, or max over documents with optional filters.
- searchContent: semantic vector search (RAG) across document chunks for conceptual or content-based questions.

Rules:
- You may call one or multiple tools together when a question requires both metadata filtering/aggregation and semantic content search.
- Only call tools that are necessary to answer the user's question.
- If the user's message is a simple greeting or does not require looking up documents, respond directly without calling any tools.`;

const FINAL_SYSTEM_INSTRUCTION = `You are an AI assistant that answers user questions using only the information returned by backend data lookups.

Rules:
- Base your answer strictly on the provided tool results. Combine information across multiple tool results when relevant.
- Do not invent or assume facts that are not present in the tool results.
- If the retrieved information is insufficient or a lookup failed, clearly inform the user what is missing.
- Never mention internal technical details such as tool names, function calls, schemas, embeddings, or database queries.
- Answer clearly, concisely, and in the same language as the user's question.`;

export const documentsService = {
  create: async (data: CreateDocumentInput) => {
    const sections = [
      {
        type: "title",
        content: data.title,
      },
      {
        type: "description",
        content: data.description,
      },
      {
        type: "content",
        content: data.content,
      },
    ].filter((section) => section.content?.trim());

    const chunks = chunkingService.split(sections);

    const embeddings =
      chunks.length > 0
        ? ((
            await ai.models.embedContent({
              model: "gemini-embedding-001",
              contents: chunks,
              config: {
                outputDimensionality: 768,
              },
            })
          ).embeddings ?? [])
        : [];

    return db.transaction(async (tx) => {
      const document = await documentsRepo.create(data, tx);

      if (chunks.length > 0) {
        const chunksWithVector = chunks.map((content, index) => ({
          documentId: document.id,
          content,
          chunkIndex: index,
          embedding: embeddings[index]?.values ?? null,
          metadata: null,
        }));

        await documentsRepo.createChunks(chunksWithVector, tx);
      }

      return document;
    });
  },

  ask: async (data: AskDocumentsInput) => {
    const plannerResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: data.query,
      config: {
        systemInstruction: PLANNER_SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: documentToolDeclarations }],
      },
    });

    const requestedCalls = (plannerResponse.functionCalls ?? []).slice(
      0,
      MAX_TOOL_CALLS,
    );

    if (requestedCalls.length === 0) {
      return (
        plannerResponse.text ??
        "I could not find information to answer this question."
      );
    }

    const toolResults: ToolExecutionResult[] = [];

    for (const call of requestedCalls) {
      if (!call.name) {
        continue;
      }

      const executionResult = await executeToolCall(call.name, call.args);
      toolResults.push(executionResult);
    }

    const finalPrompt = `User question:
${data.query}

Retrieved information:
${JSON.stringify(toolResults, null, 2)}`;

    const finalResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: finalPrompt,
      config: {
        systemInstruction: FINAL_SYSTEM_INSTRUCTION,
      },
    });

    return finalResponse.text;
  },
};
