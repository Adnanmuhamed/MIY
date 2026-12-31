import { Router } from 'express';
import { z } from 'zod';
import { nameOf, searchAreas } from '../../services/areas';

export const areasRouter = Router();

areasRouter.get('/', (req, res) => {
  const { q } = z.object({ q: z.string().max(60).default('') }).parse(req.query);
  res.json(searchAreas(q));
});

areasRouter.get('/near', (req, res) => {
  const at = z
    .object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) })
    .parse(req.query);
  res.json(nameOf(at));
});
