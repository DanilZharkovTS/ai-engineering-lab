import { Type } from "@google/genai";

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
