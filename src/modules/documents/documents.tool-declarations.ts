import { Type, type FunctionDeclaration } from "@google/genai";

export const filterParametersJsonSchema = {
  type: Type.OBJECT,
  properties: {
    query: {
      type: Type.STRING,
      description:
        "Case-insensitive substring search in title, description, or content.",
    },
    type: {
      type: Type.STRING,
      description:
        'Filter by document type (e.g., "guide", "article", "document").',
    },
    source: {
      type: Type.STRING,
      description:
        'Filter by document source (e.g., "internal-docs", "engineering-blog", "ai-notes").',
    },
    isActive: {
      type: Type.BOOLEAN,
      description: "Filter by active status.",
    },
    createdAfter: {
      type: Type.STRING,
      description:
        "ISO 8601 date-time string; include documents created on or after this date.",
    },
    createdBefore: {
      type: Type.STRING,
      description:
        "ISO 8601 date-time string; include documents created on or before this date.",
    },
  },
};

export const documentToolDeclarations: FunctionDeclaration[] = [
  {
    name: "searchDocuments",
    description:
      "Search and filter documents by metadata (type, source, isActive, creation dates), substring query, sorting, and limit. Returns document metadata without full content.",
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        ...filterParametersJsonSchema.properties,
        sortBy: {
          type: Type.STRING,
          enum: ["createdAt", "updatedAt", "title"],
          description: "Field to sort results by.",
        },
        sortOrder: {
          type: Type.STRING,
          enum: ["asc", "desc"],
          description: "Sort direction (default: asc).",
        },
        limit: {
          type: Type.INTEGER,
          description:
            "Maximum number of documents to return (1-20, default 10).",
        },
      },
    },
  },
  {
    name: "getDocument",
    description:
      "Retrieve full details and content of a single document by its UUID id.",
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        id: {
          type: Type.STRING,
          description: "UUID of the document to retrieve.",
        },
      },
      required: ["id"],
    },
  },
  {
    name: "aggregateDocuments",
    description:
      "Run database-level aggregation over documents: count matching documents, or find min/max of createdAt, updatedAt, or title. Supports optional filters.",
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        operation: {
          type: Type.STRING,
          enum: ["count", "min", "max", "avg"],
          description:
            "Aggregation operation. Use count, min, or max (avg requires numeric fields, which Document does not have).",
        },
        field: {
          type: Type.STRING,
          enum: ["createdAt", "updatedAt", "title"],
          description: "Target field (required for min and max).",
        },
        filters: filterParametersJsonSchema,
      },
      required: ["operation"],
    },
  },
  {
    name: "searchContent",
    description:
      "Perform semantic vector search (RAG) across document chunks to find passages relevant to a conceptual question or topic.",
    parametersJsonSchema: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description:
            "Natural language search query for semantic similarity search.",
        },
        limit: {
          type: Type.INTEGER,
          description: "Maximum number of chunks to return (1-10, default 5).",
        },
      },
      required: ["query"],
    },
  },
];
