import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const types = await db.question_types.findMany({ orderBy: { name: 'asc' } });
    res.status(200).json({ data: types });
  } catch (error) {
    next(error);
  }
});

export default router;