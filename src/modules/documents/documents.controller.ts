import type { NextFunction, Request, Response } from 'express';
import { documentsService } from './documents.service';

export const documentsController = {
  async getAll(_req: Request, res: Response, next: NextFunction) {
    try {
      const documents = await documentsService.getAll();
      res.json(documents);
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request<{ id: string }>, res: Response, next: NextFunction) {
    try {
      const document = await documentsService.getById(req.params.id);
      if (!document) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      res.json(document);
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await documentsService.create(req.body);
      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request<{ id: string }>, res: Response, next: NextFunction) {
    try {
      await documentsService.remove(req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },
};
