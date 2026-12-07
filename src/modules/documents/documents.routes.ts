import { Router } from 'express';
import { documentsController } from './documents.controller';
import { validateCreateDocument } from './documents.middleware';

export const documentsRoutes = Router();

documentsRoutes.post('/', validateCreateDocument, documentsController.create);
