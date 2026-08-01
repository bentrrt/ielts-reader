import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { checkLevel1Threshold, checkLevel2Threshold, logHintEvent } from '../lib/gate-check';
import { LEVEL_1_HINT_TEXT, isValidSearchCategory, type SearchCategory } from '../constants/search-categories';

const router = Router();

/**
 * GET /api/attempts/:attemptId/blocks/:blockId/level-1-hint
 * Returns Level 1 strategy hint. Gated: cycle_count >= 2, block not cleared.
 */
router.get(
  '/api/attempts/:attemptId/blocks/:blockId/level-1-hint',
  requireAuth,
  requireRole('student'),
  async (req: Request<{ attemptId: string; blockId: string }>, res: Response, next: NextFunction) => {
    try {
      const { attemptId, blockId } = req.params;

      const block = await db.attempt_blocks.findFirst({
        where: { attempt_id: attemptId, block_id: blockId },
        include: {
          attempts: true,
          question_blocks: { include: { question_types: true } },
        },
      });

      if (!block) return res.status(404).json({ error: 'NotFound', message: 'Block not found.' });
      if (block.attempts.student_id !== req.user!.id) {
        return res.status(403).json({ error: 'Forbidden', message: 'Not your attempt.' });
      }

      if (!checkLevel1Threshold(block)) {
        return res.status(403).json({ error: 'Gated', message: 'Level 1 hint not yet unlocked.' });
      }

      const cat = block.question_blocks.question_types.search_category;
      if (!isValidSearchCategory(cat)) {
        return res.status(200).json({ data: { text: 'No strategy hint available for this question type.' } });
      }

      await logHintEvent(block.attempt_block_id, 'level_1', null);

      res.status(200).json({
        data: { text: LEVEL_1_HINT_TEXT[cat as SearchCategory], search_category: cat },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/attempts/:attemptId/blocks/:blockId/questions/:questionId/level-2-hint
 * Returns Level 2 paragraph evidence highlight. Gated: cycle_count >= 3, question not resolved.
 */
router.get(
  '/api/attempts/:attemptId/blocks/:blockId/questions/:questionId/level-2-hint',
  requireAuth,
  requireRole('student'),
  async (req: Request<{ attemptId: string; blockId: string; questionId: string }>, res: Response, next: NextFunction) => {
    try {
      const { attemptId, blockId, questionId } = req.params;

      const block = await db.attempt_blocks.findFirst({
        where: { attempt_id: attemptId, block_id: blockId },
        include: { attempts: true },
      });

      if (!block) return res.status(404).json({ error: 'NotFound', message: 'Block not found.' });
      if (block.attempts.student_id !== req.user!.id) {
        return res.status(403).json({ error: 'Forbidden', message: 'Not your attempt.' });
      }

      const resolved = await db.question_attempts.findFirst({
        where: {
          is_correct: true,
          question_id: questionId,
          cycle_submissions: { attempt_block_id: block.attempt_block_id },
        },
      });

      const questionState = { question_id: questionId, resolved: !!resolved };

      if (!checkLevel2Threshold(block, questionState)) {
        return res.status(403).json({ error: 'Gated', message: 'Level 2 hint not yet unlocked.' });
      }

      const evidence = await db.question_evidence.findMany({
        where: { question_id: questionId },
        include: { paragraphs: { select: { paragraph_id: true, paragraph_number: true, content: true } } },
      });

      await logHintEvent(block.attempt_block_id, 'level_2', questionId);

      res.status(200).json({
        data: {
          paragraphs: evidence.map((e) => ({
            paragraph_id: e.paragraphs.paragraph_id,
            paragraph_number: e.paragraphs.paragraph_number,
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
