import type { NextFunction, Request, Response } from 'express';

export function validateCreateDocument(req: Request, res: Response, next: NextFunction) {
  const { title, content } = req.body ?? {};

  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Field "title" is required and must be a non-empty string' });
    return;
  }

  if (typeof content !== 'string' || !content.trim()) {
    res.status(400).json({ error: 'Field "content" is required and must be a non-empty string' });
    return;
  }

  next();
}
