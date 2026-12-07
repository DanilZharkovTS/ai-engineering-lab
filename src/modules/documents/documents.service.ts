import { documentsRepo } from './documents.repo';
import type { CreateDocumentInput } from './documents.schema';

export const documentsService = {
  create(data: CreateDocumentInput) {
    return documentsRepo.create(data);
  },
};
