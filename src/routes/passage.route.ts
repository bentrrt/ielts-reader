import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
const router = Router();

/**
 * GET /api/passages/:id
 * Fetches a passage by passage_id along with its paragraphs, question blocks, and nested questions.
 */
router.get('/:id',requireAuth, requireRole('admin') ,async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const passage = await db.passages.findUnique({
      where: { 
        passage_id: id 
      },
      include: {
        paragraphs: {
          where: { paragraph_number: { equals: 2 } },
        },
        question_blocks: {
          orderBy: { 
            block_order: 'asc' 
          },
          include: {
            questions: true, // Set to true or add orderBy matching your questions model
          },
        },
      },
    });

    if (!passage) {
      return res.status(404).json({
        error: 'NotFound',
        message: `Passage with ID '${id}' was not found.`,
      });
    }

    res.status(200).json({
      data: passage,
    });
  } catch (error) {
    console.error('ERROR in GET /:id:')
    next(error);
  }
});

export default router;