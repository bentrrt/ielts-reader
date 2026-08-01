import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

/**
 * GET /api/passages
 * List all passages (summary, no nested data). Available to both roles.
 */
router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const passages = await db.passages.findMany({
      where: { deleted_at: null },
      orderBy: { created_at: 'desc' },
      select: {
        passage_id: true,
        title: true,
        source: true,
        created_at: true,
        _count: { select: { question_blocks: true } },
      },
    });
    res.status(200).json({ data: passages });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/passages/:id
 * Full detail: passage + paragraphs + question_blocks with questions and evidence.
 */
router.get('/:id', requireAuth, async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  try {
    const passage = await db.passages.findUnique({
      where: { passage_id: req.params.id, deleted_at: null },
      include: {
        paragraphs: { orderBy: { paragraph_number: 'asc' } },
        question_blocks: {
          orderBy: { block_order: 'asc' },
          include: {
            question_types: { select: { name: true, search_category: true } },
            questions: {
              orderBy: { question_order: 'asc' },
              include: {
                question_evidence: { include: { paragraphs: { select: { paragraph_id: true, paragraph_number: true } } } },
                question_acceptable_answers: { select: { acceptable_text: true } },
              },
            },
          },
        },
      },
    });

    if (!passage) {
      return res.status(404).json({ error: 'NotFound', message: 'Passage not found.' });
    }
    res.status(200).json({ data: passage });
  } catch (error) {
    next(error);
  }
});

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