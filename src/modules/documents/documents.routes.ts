import { Router } from 'express';
import { documentsController } from './documents.controller';
import { validateCreateDocument } from './documents.middleware';

export const documentsRoutes = Router();

documentsRoutes.get('/', documentsController.getAll);
documentsRoutes.get('/:id', documentsController.getById);
documentsRoutes.post('/', validateCreateDocument, documentsController.create);
documentsRoutes.delete('/:id', documentsController.remove);
