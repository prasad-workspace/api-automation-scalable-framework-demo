import { Router } from 'express';
import { CategoriesStore } from './categories.store.js';

export function createCategoriesRouter(store: CategoriesStore) {
  const router = Router();
  router.get('/', (_req, res) => res.json({ data: store.list() }));
  router.get('/:id', (req, res) => res.json({ data: store.get(req.params.id) }));
  router.post('/', (req, res) => res.status(201).json({ data: store.create(req.body) }));
  router.put('/:id', (req, res) => res.json({ data: store.replace(req.params.id, req.body) }));
  router.patch('/:id', (req, res) => res.json({ data: store.patch(req.params.id, req.body) }));
  router.delete('/:id', (req, res) => { store.delete(req.params.id); res.status(204).end(); });
  return router;
}
