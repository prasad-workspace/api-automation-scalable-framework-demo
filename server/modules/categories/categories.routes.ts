import { Router } from 'express';
import { paginate, readPagination } from '../../utils/pagination';
import { CategoriesStore } from './categories.store';

export function createCategoriesRouter(store: CategoriesStore) {
  const router = Router();
  router.get('/', (req, res) => res.json(paginate(store.list(), readPagination(req.query))));
  router.get('/:id', (req, res) => res.json({ data: store.get(req.params.id) }));
  router.post('/', (req, res) => res.status(201).json({ data: store.create(req.body) }));
  router.put('/:id', (req, res) => res.json({ data: store.replace(req.params.id, req.body) }));
  router.patch('/:id', (req, res) => res.json({ data: store.patch(req.params.id, req.body) }));
  router.delete('/:id', (req, res) => { store.delete(req.params.id); res.status(204).end(); });
  return router;
}
