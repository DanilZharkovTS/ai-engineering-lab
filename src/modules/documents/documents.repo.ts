import type { Vector } from "@prisma/orm-extension-pgvector/codec-types";
import { or, type CreateInput } from "@prisma/orm-postgres/orm-client";
import type { Contract } from "../../prisma/contract.d";
import { db } from "../../prisma/db";
import type { CreateDocumentInput } from "./documents.schema";

export type DbClient = Pick<typeof db, "orm">;
export type CreateDocumentChunkInput = CreateInput<Contract, "DocumentChunk">;

export interface DocumentFilters {
  query?: string;
  type?: string;
  source?: string;
  isActive?: boolean;
  createdAfter?: Date;
  createdBefore?: Date;
}

export interface SearchDocumentsParams extends DocumentFilters {
  sortBy?: "createdAt" | "updatedAt" | "title";
  sortOrder?: "asc" | "desc";
  limit?: number;
}

export type DocumentMinMaxField = "createdAt" | "updatedAt" | "title";

export type AggregateDocumentsParams =
  | {
      operation: "count";
      filters?: DocumentFilters;
    }
  | {
      operation: "min" | "max";
      field: DocumentMinMaxField;
      filters?: DocumentFilters;
    };

function buildFilteredDocumentsQuery(
  filters: DocumentFilters | undefined,
  client: DbClient,
) {
  let query = client.orm.public.Document;

  if (!filters) {
    return query;
  }

  if (filters.query) {
    const pattern = `%${filters.query}%`;
    query = query.where((d) =>
      or(
        d.title.ilike(pattern),
        d.description.ilike(pattern),
        d.content.ilike(pattern),
      ),
    );
  }

  if (filters.type !== undefined) {
    query = query.where((d) => d.type.eq(filters.type!));
  }

  if (filters.source !== undefined) {
    query = query.where((d) => d.source.eq(filters.source!));
  }

  if (filters.isActive !== undefined) {
    query = query.where((d) => d.isActive.eq(filters.isActive!));
  }

  if (filters.createdAfter !== undefined) {
    query = query.where((d) => d.createdAt.gte(filters.createdAfter!));
  }

  if (filters.createdBefore !== undefined) {
    query = query.where((d) => d.createdAt.lte(filters.createdBefore!));
  }

  return query;
}

export const documentsRepo = {
  create(data: CreateDocumentInput, client: DbClient = db) {
    return client.orm.public.Document.create({
      title: data.title,
      content: data.content,
      description: data.description ?? null,
      type: data.type ?? "document",
      source: data.source ?? null,
      sourceUrl: data.sourceUrl ?? null,
    });
  },

  createChunks(
    chunks: readonly CreateDocumentChunkInput[],
    client: DbClient = db,
  ) {
    return client.orm.public.DocumentChunk.createAll(chunks);
  },

  findMany(params: SearchDocumentsParams, client: DbClient = db) {
    let query = buildFilteredDocumentsQuery(params, client);

    if (params.sortBy) {
      const direction = params.sortOrder ?? "asc";
      const sortField = params.sortBy;
      query = query.orderBy((d) =>
        direction === "desc" ? d[sortField].desc() : d[sortField].asc(),
      );
    }

    return query
      .select(
        "id",
        "title",
        "description",
        "type",
        "source",
        "sourceUrl",
        "isActive",
        "createdAt",
        "updatedAt",
      )
      .limit(params.limit ?? 10)
      .all();
  },

  findById(id: string, client: DbClient = db) {
    return client.orm.public.Document.where((d) => d.id.eq(id)).first();
  },

  async aggregate(params: AggregateDocumentsParams, client: DbClient = db) {
    const query = buildFilteredDocumentsQuery(params.filters, client);

    if (params.operation === "count") {
      const result = await query.aggregate((a) => ({ value: a.count() }));
      return { operation: "count" as const, value: result.value };
    }

    if (params.operation === "min") {
      const result = await query.aggregate((a) => ({
        value: a.min(params.field),
      }));
      return {
        operation: "min" as const,
        field: params.field,
        value: result.value,
      };
    }

    const result = await query.aggregate((a) => ({
      value: a.max(params.field),
    }));
    return {
      operation: "max" as const,
      field: params.field,
      value: result.value,
    };
  },

  findChunksByVector: async (vector: Vector<768>, limit = 10) => {
    const plan = db.sql.public.DocumentChunk.select(
      "id",
      "documentId",
      "chunkIndex",
      "content",
    )
      .select("distance", (f, fns) => fns.cosineDistance(f.embedding, vector))
      .orderBy((f, fns) => fns.cosineDistance(f.embedding, vector), {
        direction: "asc",
      })
      .limit(limit)
      .build();

    const results = await db.runtime().query(plan);

    return results;
  },
};
