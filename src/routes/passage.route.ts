import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// ... existing GET /:id route stays as-is (with the paragraphs orderBy fix applied) ...

/**
 * POST /api/passages
 * Creates a passage with its paragraphs in one transaction.
 */
router.post('/', requireAuth, requireRole('admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, source, paragraphs } = req.body;

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'ValidationError', message: 'title is required.' });
    }
    if (!Array.isArray(paragraphs) || paragraphs.length === 0) {
      return res.status(400).json({ error: 'ValidationError', message: 'At least one paragraph is required.' });
    }
    for (const p of paragraphs) {
      if (typeof p.paragraph_number !== 'number' || typeof p.content !== 'string' || !p.content.trim()) {
        return res.status(400).json({
          error: 'ValidationError',
          message: 'Each paragraph needs a numeric paragraph_number and non-empty content.',
        });
      }
    }

    const passage = await db.passages.create({
      data: {
        title,
        source: source ?? null,
        created_by_admin_id: req.user!.id,
        paragraphs: {
          create: paragraphs.map((p: { paragraph_number: number; content: string }) => ({
            paragraph_number: p.paragraph_number,
            content: p.content,
          })),
        },
      },
      include: { paragraphs: { orderBy: { paragraph_number: 'asc' } } },
    });

    res.status(201).json({ data: passage });
  } catch (error) {
    next(error);
  }
});

export default router;