import { Type, type FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import { embedQuery } from '../../shared/lib/gemini';
import { documentsRepo } from './documents.repo';

const MAX_DOCUMENT_CONTENT_CHARS = 8000;
const MAX_CHUNK_CONTENT_CHARS = 2000;

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) {
    return text;
  }
  return `${text.slice(0, maxChars)}... [truncated]`;
}

const documentFiltersSchema = z.object({
  query: z.string().trim().min(1).optional(),
  type: z.string().trim().min(1).optional(),
  source: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
  createdAfter: z.coerce.date().optional(),
  createdBefore: z.coerce.date().optional(),
});

export const searchDocumentsInputSchema = documentFiltersSchema.extend({
  sortBy: z.enum(['createdAt', 'updatedAt', 'title']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  limit: z.number().int().min(1).max(20).default(10),
});

export type SearchDocumentsInput = z.infer<typeof searchDocumentsInputSchema>;

export const getDocumentInputSchema = z.object({
  id: z.string().uuid('Document id must be a valid UUID'),
});

export type GetDocumentInput = z.infer<typeof getDocumentInputSchema>;

export const aggregateDocumentsInputSchema = z
  .object({
    operation: z.enum(['count', 'min', 'max', 'avg']),
    field: z.enum(['createdAt', 'updatedAt', 'title']).optional(),
    filters: documentFiltersSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.operation === 'avg') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Operation "avg" is not supported because Document has no numeric fields',
        path: ['operation'],
      });
    }
    if ((data.operation === 'min' || data.operation === 'max') && !data.field) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Field is required for "${data.operation}" operation`,
        path: ['field'],
      });
    }
  });

export type AggregateDocumentsInput = z.infer<typeof aggregateDocumentsInputSchema>;

export const searchContentInputSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required'),
  limit: z.number().int().min(1).max(10).default(5),
});

export type SearchContentInput = z.infer<typeof searchContentInputSchema>;

async function searchDocumentsTool(params: SearchDocumentsInput) {
  const documents = await documentsRepo.findMany(params);
  return {
    count: documents.length,
    documents,
  };
}

async function getDocumentTool(params: GetDocumentInput) {
  const document = await documentsRepo.findById(params.id);
  if (!document) {
    return {
      found: false,
      id: params.id,
    };
  }

  return {
    found: true,
    document: {
      ...document,
      content: truncateText(document.content, MAX_DOCUMENT_CONTENT_CHARS),
    },
  };
}

async function aggregateDocumentsTool(params: AggregateDocumentsInput) {
  if (params.operation === 'count') {
    return documentsRepo.aggregate({
      operation: 'count',
      filters: params.filters,
    });
  }

  if (params.operation === 'min' || params.operation === 'max') {
    return documentsRepo.aggregate({
      operation: params.operation,
      field: params.field!,
      filters: params.filters,
    });
  }

  throw new Error(`Unsupported aggregate operation: ${params.operation}`);
}

async function searchContentTool(params: SearchContentInput) {
  const queryVector = await embedQuery(params.query);
  const chunks = await documentsRepo.findChunksByVector(queryVector, params.limit);

  return {
    count: chunks.length,
    chunks: chunks.map((chunk) => ({
      id: chunk.id,
      documentId: chunk.documentId,
      chunkIndex: chunk.chunkIndex,
      distance: chunk.distance,
      content: truncateText(chunk.content, MAX_CHUNK_CONTENT_CHARS),
    })),
  };
}

function createValidatedHandler<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  handler: (input: z.infer<TSchema>) => Promise<unknown>
) {
  return async (rawArgs: unknown): Promise<unknown> => {
    const parsed = schema.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      const details = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid tool arguments: ${details}`);
    }

    return handler(parsed.data);
  };
}

export const toolHandlers: Record<string, (rawArgs: unknown) => Promise<unknown>> = {
  searchDocuments: createValidatedHandler(searchDocumentsInputSchema, searchDocumentsTool),
  getDocument: createValidatedHandler(getDocumentInputSchema, getDocumentTool),
  aggregateDocuments: createValidatedHandler(aggregateDocumentsInputSchema, aggregateDocumentsTool),
  searchContent: createValidatedHandler(searchContentInputSchema, searchContentTool),
};

export interface ToolExecutionResult {
  name: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

export async function executeToolCall(
  name: string,
  rawArgs: unknown
): Promise<ToolExecutionResult> {
  if (!Object.hasOwn(toolHandlers, name)) {
    return {
      name,
      ok: false,
      error: `Tool "${name}" is not registered`,
    };
  }

  try {
    const result = await toolHandlers[name](rawArgs);
    return {
      name,
      ok: true,
      result,
    };
  } catch (error) {
    return {
      name,
      ok: false,
      error: error instanceof Error ? error.message : 'Tool execution failed',
    };
  }
}

const filterParametersJsonSchema = {
  type: Type.OBJECT,
  properties: {
    query: {
      type: Type.STRING,
      description: 'Case-insensitive substring search in title, description, or content.',
    },
    type: {
      type: Type.STRING,
      description: 'Filter by document type (e.g., "guide", "article", "document").',
    },
    source: {
      type: Type.STRING,
      description: 'Filter by document source (e.g., "internal-docs", "engineering-blog", "ai-notes").',
    },
    isActive: {
      type: Type.BOOLEAN,
      description: 'Filter by active status.',
    },
    createdAfter: {
      type: Type.STRING,
      description: 'ISO 8601 date-time string; include documents created on or after this date.',
    },
    createdBefore: {
      type: Type.STRING,
      description: 'ISO 8601 date-time string; include documents created on or before this date.',
    },
  },
};

export const documentToolDeclarations: FunctionDeclaration[] = [
  {
    name: 'searchDocuments',
    description:
      'Search and filter documents by metadata (type, source, isActive, creation dates), substring query, sorting, and limit. Returns document metadata without full content.',
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        ...filterParametersJsonSchema.properties,
        sortBy: {
          type: Type.STRING,
          enum: ['createdAt', 'updatedAt', 'title'],
          description: 'Field to sort results by.',
        },
        sortOrder: {
          type: Type.STRING,
          enum: ['asc', 'desc'],
          description: 'Sort direction (default: asc).',
        },
        limit: {
          type: Type.INTEGER,
          description: 'Maximum number of documents to return (1-20, default 10).',
        },
      },
    },
  },
  {
    name: 'getDocument',
    description:
      'Retrieve full details and content of a single document by its UUID id.',
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        id: {
          type: Type.STRING,
          description: 'UUID of the document to retrieve.',
        },
      },
      required: ['id'],
    },
  },
  {
    name: 'aggregateDocuments',
    description:
      'Run database-level aggregation over documents: count matching documents, or find min/max of createdAt, updatedAt, or title. Supports optional filters.',
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        operation: {
          type: Type.STRING,
          enum: ['count', 'min', 'max', 'avg'],
          description: 'Aggregation operation. Use count, min, or max (avg requires numeric fields, which Document does not have).',
        },
        field: {
          type: Type.STRING,
          enum: ['createdAt', 'updatedAt', 'title'],
          description: 'Target field (required for min and max).',
        },
        filters: filterParametersJsonSchema,
      },
      required: ['operation'],
    },
  },
  {
    name: 'searchContent',
    description:
      'Perform semantic vector search (RAG) across document chunks to find passages relevant to a conceptual question or topic.',
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Natural language search query for semantic similarity search.',
        },
        limit: {
          type: Type.INTEGER,
          description: 'Maximum number of chunks to return (1-10, default 5).',
        },
      },
      required: ['query'],
    },
  },
];
