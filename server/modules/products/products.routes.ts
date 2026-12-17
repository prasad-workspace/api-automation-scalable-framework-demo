import { Router } from 'express';
import { ApiError } from '../../errors/api-error';
import { paginate, readPagination } from '../../utils/pagination';
import { ProductsStore } from './products.store';

export function createProductsRouter(store: ProductsStore) {
  const router = Router();
  router.get('/', (req, res) => {
    const categoryId = req.query.categoryId;
    if (categoryId !== undefined && typeof categoryId !== 'string') throw new ApiError(400, 'VALIDATION_ERROR', 'Category filter is invalid.', { categoryId: 'must be a string' });
    res.json(paginate(store.list(categoryId as string | undefined), readPagination(req.query)));
  });
  router.get('/:id', (req, res) => res.json({ data: store.get(req.params.id) }));
  router.post('/', (req, res) => res.status(201).json({ data: store.create(req.body) }));
  router.put('/:id', (req, res) => res.json({ data: store.replace(req.params.id, req.body) }));
  router.patch('/:id', (req, res) => res.json({ data: store.patch(req.params.id, req.body) }));
  router.delete('/:id', (req, res) => { store.delete(req.params.id); res.status(204).end(); });
  return router;
}
