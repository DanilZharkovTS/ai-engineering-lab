import "dotenv/config";
import { db } from "./db";
import { documentsService } from "../modules/documents/documents.service";
import type { CreateDocumentInput } from "../modules/documents/documents.schema";

const sampleDocuments: CreateDocumentInput[] = [
  {
    title: "Retrieval-Augmented Generation (RAG) Architecture Guide",
    type: "guide",
    source: "internal-docs",
    description:
      "A comprehensive overview of Retrieval-Augmented Generation (RAG) pipelines, document chunking strategies, vector embeddings with pgvector, cosine similarity search, and prompt grounding techniques for production AI applications.",
    content: `Retrieval-Augmented Generation, commonly known as RAG, is an architectural pattern that combines large language models with external knowledge retrieval. Instead of relying solely on parametric knowledge memorized during pre-training, a RAG system retrieves relevant context from a database at query time and injects that context into the model prompt. This approach dramatically reduces hallucinations, enables answers over private or rapidly changing data, and allows teams to cite exact source passages without fine-tuning the underlying model.

The ingestion pipeline is the foundation of any reliable RAG application. When a new document arrives, it is normalized into clean text and split into smaller, semantically coherent segments called chunks. Chunk size is a critical trade-off: if chunks are too large, irrelevant noise dilutes the embedding vector and wastes context window tokens; if chunks are too small, individual sentences lose surrounding context and become ambiguous. A common starting point is 300 to 500 words per chunk, often with a small overlap of 50 words between adjacent chunks so that ideas spanning a boundary remain intact. Metadata such as document title, section type, source URL, and chunk index should always be stored alongside each chunk to support filtering and attribution.

Once chunks are produced, each chunk is converted into a dense numerical vector using an embedding model such as Google Gemini gemini-embedding-001. Embeddings map text into a high-dimensional geometric space where semantically similar passages lie close together. Choosing a fixed dimensionality like 768 dimensions balances retrieval accuracy against storage footprint and index speed. In PostgreSQL, the pgvector extension provides native vector column types such as vector(768) and distance operators including cosine distance, L2 Euclidean distance, and inner product. Storing embeddings inside the same relational database as business entities allows transactional writes, meaning a document and all of its chunks are committed atomically.

At query time, the user question is embedded with the same model, preferably using a retrieval-query task type when supported by the provider. The backend then executes a nearest-neighbor query ordered by ascending cosine distance to fetch the top-k most relevant chunks. For small datasets, an exact sequential scan is fast and accurate, while larger datasets benefit from approximate nearest-neighbor indexes such as HNSW (Hierarchical Navigable Small World) or IVFFlat. After retrieving the top chunks, the application formats them into a clearly delimited Context block and instructs the generative model to answer strictly from the provided sources. If the retrieved passages do not contain the answer, the system prompt should explicitly require the model to acknowledge the gap rather than fabricate details.

Evaluating and iterating on a RAG pipeline requires measuring both retrieval quality and generation faithfulness. Retrieval metrics such as Recall@K and Mean Reciprocal Rank verify whether the right chunks appear in the top results, while generation checks ensure the final response stays grounded in those chunks. Adding hybrid search—combining pgvector semantic similarity with PostgreSQL full-text search using tsvector and tsquery—further improves recall when users search for exact identifiers, error codes, or product names. Together, clean chunking, consistent embeddings, transactional storage, and strict prompt grounding form a production-ready RAG foundation.`,
  },
  {
    title: "PostgreSQL Indexing, pgvector Tuning, and Query Performance",
    type: "article",
    source: "engineering-blog",
    description:
      "Deep dive into PostgreSQL indexing internals, B-tree vs GIN vs HNSW vector indexes, EXPLAIN ANALYZE diagnostics, connection pooling, and transactional consistency for high-throughput Node.js backends.",
    content: `PostgreSQL is one of the most versatile relational databases available, capable of serving transactional workloads, JSONB document queries, full-text search, and vector similarity search within a single engine. Understanding how PostgreSQL executes queries and chooses indexes is essential when scaling an application from a few thousand rows to tens of millions. Whenever a query feels slow, the first diagnostic step should be running EXPLAIN (ANALYZE, BUFFERS) to inspect whether the planner selected a sequential scan, an index scan, or an index-only scan, and to compare estimated row counts against actual row counts.

The default B-tree index handles equality and range predicates on scalar columns such as UUIDs, timestamps, foreign keys, and composite unique constraints. For example, indexing (documentId, chunkIndex) enforces uniqueness per document while accelerating ordered chunk lookups. However, B-tree indexes cannot accelerate containment queries on JSONB columns or array membership checks. For JSONB metadata columns, a GIN (Generalized Inverted Index) enables fast lookups using the @> containment operator, though it comes with higher write amplification during bulk inserts.

When working with pgvector embeddings, choosing the right vector index determines both query latency and recall. Without an index, PostgreSQL performs an exact sequential scan computing cosine distance against every row in the table. While exact scans guarantee 100 percent recall and work well under ten thousand chunks, latency grows linearly with table size. Adding an HNSW index using vector_cosine_ops builds a multi-layer proximity graph that delivers sub-10-millisecond approximate nearest-neighbor queries even at hundreds of thousands of vectors. Key HNSW build parameters include m (maximum connections per node, commonly 16) and ef_construction (search breadth during index creation, commonly 64 to 128). At query time, setting hnsw.ef_search trades a few milliseconds of latency for higher recall.

Connection management is equally important in Node.js services. Each PostgreSQL backend process consumes memory and CPU context-switching overhead, so opening a new TCP connection per HTTP request quickly exhausts max_connections under load. Using a bounded connection pool such as pg.Pool keeps a steady number of warm connections ready for reuse. Long-running external operations, such as calling an LLM or embedding API over HTTP, should never run inside an open database transaction. Holding a transaction open during network I/O locks a pool connection and can block vacuuming or cause lock contention. Instead, perform external API calls first, then wrap the resulting inserts and updates in a short, atomic transaction.

Finally, keep schema migrations disciplined and reproducible. Explicit, versioned migrations ensure that staging and production environments share identical column types—such as TIMESTAMPTZ for UTC-safe timestamps, JSONB for structured metadata, and vector(768) for fixed-length embeddings. Monitoring slow queries via pg_stat_statements alongside pool wait times provides early warning before bottlenecks affect end users.`,
  },
  {
    title: "Node.js and TypeScript Backend Architecture Best Practices",
    type: "guide",
    source: "internal-docs",
    description:
      "Practical guidelines for structuring modular Express and TypeScript APIs with clear separation between routes, validation middleware, controllers, services, and repositories.",
    content: `A maintainable Node.js and TypeScript backend relies on clear module boundaries and predictable data flow. Organizing code by domain feature—such as placing documents.routes.ts, documents.middleware.ts, documents.controller.ts, documents.service.ts, documents.repo.ts, and documents.schema.ts inside src/modules/documents—keeps related logic together as the codebase grows. Each layer has a single responsibility, making the application easier to test, refactor, and reason about.

At the boundary of the application, HTTP routes should remain thin and declarative. A route file maps an HTTP method and path to a validation middleware and a controller handler. Request validation belongs in middleware using a schema library like Zod. By parsing req.body with safeParse and reassigning req.body = parsed.data, the middleware guarantees that downstream controllers receive strictly typed, trimmed, and sanitized payloads with any unexpected extra properties stripped out. If validation fails, the middleware immediately responds with HTTP 400 and structured field errors, preventing invalid data from ever reaching business logic.

Controllers act as the thin adapter between Express and the application domain. A controller extracts validated body or route parameters, delegates work to the service layer, sets the appropriate HTTP status code—such as 201 Created for new resources or 200 OK for queries—and forwards unexpected errors to Express's centralized error-handling middleware via next(error). Controllers should never contain SQL queries, ORM calls, or complex branching business rules.

The service layer orchestrates use cases across repositories, external SDKs, and domain helpers. For example, creating a document involves splitting text into chunks via a dedicated chunking service, calling an external embedding API, and persisting both the document and its chunks inside a single database transaction. Keeping external API calls outside the transaction while keeping database writes atomic ensures resilience against transient network failures. Similarly, the repository layer encapsulates all database access—whether using typed ORM methods or SQL query builders—and exposes clean, domain-oriented functions that accept an optional transaction client.

TypeScript strict mode ties all of these layers together. Inferring DTO types directly from Zod schemas with z.infer eliminates drift between runtime validation and compile-time types. Likewise, deriving database input types from the generated data contract catches field typos and dimension mismatches at build time rather than in production. Combined with a centralized error handler and graceful shutdown hooks for closing database pools, this layered architecture scales cleanly from small prototypes to production services.`,
  },
  {
    title: "AI Agents, Tool Calling, and Structured Outputs in Production",
    type: "article",
    source: "ai-notes",
    description:
      "Overview of building reliable AI agents with Gemini, designing deterministic tool schemas, handling retries and rate limits, and combining structured JSON outputs with RAG.",
    content: `Modern AI applications increasingly go beyond single-turn text completion by integrating tool calling, structured outputs, and multi-step agent loops. When a language model is given well-defined tools—such as searching a vector database, fetching a user record, or querying an external API—it can decide at runtime which information it needs before synthesizing a final answer. However, giving a model autonomy introduces new failure modes around schema adherence, latency, infinite loops, and error recovery that engineers must handle explicitly.

Tool definitions act as the API contract between your backend and the model. Every tool should have a concise, unambiguous name, a clear description explaining when to use it and when not to use it, and a strict parameter schema. Ambiguous descriptions cause models to invoke the wrong tool or omit required arguments. When a model emits a tool call, the backend executes the corresponding function deterministically, validates its arguments, and returns either the structured result or a clear, actionable error message so the model can self-correct on the next turn.

Structured outputs complement tool calling when the application needs machine-readable JSON rather than free-form prose. By providing a JSON Schema or Zod-derived response schema, you constrain the model to emit valid JSON matching expected fields, enums, and types. Even with schema enforcement enabled, production systems should always parse and validate model responses at runtime before persisting them to a database or returning them to clients.

Reliability in production also requires defensive handling of external AI provider APIs. Network timeouts, HTTP 429 rate limits, and transient 5xx responses are normal occurrences at scale. Implementing exponential backoff with jitter for idempotent embedding and generation requests prevents cascading failures, while bounding maximum retry attempts protects request latency budgets. Logging token usage, model latency, and prompt versions for every request makes it possible to track costs and debug quality regressions whenever a prompt or model version changes.

Finally, combining RAG with tool calling gives agents grounded access to private knowledge bases. Rather than stuffing entire manuals into every system prompt, the agent can invoke a document search tool with targeted queries, inspect the returned chunks, and synthesize a concise answer backed by verified sources.`,
  },
  {
    title: "Dockerizing Node.js Services with PostgreSQL and pgvector",
    type: "guide",
    source: "devops-handbook",
    description:
      "Step-by-step guide to containerizing a TypeScript Node.js API alongside a PostgreSQL + pgvector database using Docker Compose, health checks, and environment configuration.",
    content: `Containerizing a Node.js and PostgreSQL application with Docker ensures that every developer and deployment environment runs the exact same database version, extensions, and Node runtime. For AI engineering projects that rely on pgvector, using the official pgvector/pgvector Docker image—such as pgvector/pgvector:pg17—eliminates manual C extension compilation across macOS, Linux, and CI runners. Mounting a named Docker volume to /var/lib/postgresql/data preserves database state across container restarts while keeping local setup reproducible.

A clean Docker Compose setup defines at least two services: the PostgreSQL database with pgvector preinstalled, and the Node.js application service. Including a healthcheck on the database service using pg_isready ensures that the API container waits until PostgreSQL is ready to accept TCP connections before running migrations or starting the HTTP server. Environment variables such as DATABASE_URL, PORT, and GEMINI_API_KEY should be injected via an .env file or secret manager rather than baked into Docker images.

For the Node.js Dockerfile, multi-stage builds keep production images small and secure. The builder stage installs dependencies with npm ci, runs TypeScript typechecking and compilation, and emits any generated artifacts such as contract.json and contract.d.ts. The final runtime stage copies only production dependencies, compiled output, and required runtime files, running as a non-root user to minimize the container's attack surface.

In production, graceful shutdown handling is essential when orchestrators like Kubernetes or ECS replace containers during rolling deployments. When the process receives SIGTERM or SIGINT, the Express server should stop accepting new connections via server.close(), allow in-flight requests to finish, and then close the PostgreSQL connection pool via db.close() before exiting cleanly. Combining health check endpoints, non-root containers, and graceful pool teardown prevents dropped requests and database connection leaks during deployments.`,
  },
];

async function seed() {
  console.log(
    `Seeding ${sampleDocuments.length} documents with chunks and embeddings...`,
  );

  for (const doc of sampleDocuments) {
    const created = await documentsService.create(doc);
    console.log(`Created document "${created.title}" (${created.id})`);
  }

  console.log("Seed completed successfully.");
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
