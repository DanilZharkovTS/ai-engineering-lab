import { documentsRepo, type CreateDocumentInput } from './documents.repo';

export const documentsService = {
  getAll() {
    return documentsRepo.findAll();
  },

  getById(id: string) {
    return documentsRepo.findById(id);
  },

  create(data: CreateDocumentInput) {
    return documentsRepo.create(data);
  },

  remove(id: string) {
    return documentsRepo.remove(id);
  },
};
