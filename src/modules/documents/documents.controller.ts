import type { NextFunction, Request, Response } from 'express';
import { documentsService } from './documents.service';

export const documentsController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await documentsService.create(req.body);
      res.status(201).json(created);
    } catch (error) {
      next(error);
    }
  },
};
