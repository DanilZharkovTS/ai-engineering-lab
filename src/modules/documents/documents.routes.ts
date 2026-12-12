import { Router } from "express";
import { documentsController } from "./documents.controller";
import {
  validateAskDocuments,
  validateCreateDocument,
} from "./documents.middleware";

export const documentsRoutes = Router();

documentsRoutes.post("/", validateCreateDocument, documentsController.create);
documentsRoutes.post("/ask", validateAskDocuments, documentsController.ask);
