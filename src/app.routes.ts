import { Router } from 'express';
import { documentsRoutes } from './modules/documents/documents.routes';

export const appRoutes = Router();

appRoutes.use('/documents', documentsRoutes);
