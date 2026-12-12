import type { NextFunction, Request, Response } from "express";
import { askDocumentsSchema, createDocumentSchema } from "./documents.schema";

export function validateCreateDocument(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const parsed = createDocumentSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  req.body = parsed.data;
  next();
}

export function validateAskDocuments(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const parsed = askDocumentsSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  req.body = parsed.data;
  next();
}
