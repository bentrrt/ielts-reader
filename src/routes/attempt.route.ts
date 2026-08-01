import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { isAnswerCorrect } from '../lib/answer-matching';
import { checkLevel1Threshold, checkLevel2Threshold } from '../lib/gate-check';

const router = Router();

/**
 * GET /api/attempts/:id
 * Returns full attempt state: passages, blocks with cycle counts, gating state, resolved questions.
 */
router.get('/:id', requireAuth, async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
  try {
    const attempt = await db.attempts.findUnique({
      where: { attempt_id: req.params.id },
      include: {
        attempt_passages: { orderBy: { passage_order: 'asc' }, include: { passages: { select: { title: true, source: true } } } },
        attempt_blocks: {
          orderBy: { block_id: 'asc' },
          include: {
            question_blocks: {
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
        },
      },
    });

    if (!attempt) return res.status(404).json({ error: 'NotFound', message: 'Attempt not found.' });
    if (attempt.student_id !== req.user!.id && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden', message: 'This attempt does not belong to you.' });
    }

    // Resolve which questions are already correct per block
    const blocksWithState = await Promise.all(
      attempt.attempt_blocks.map(async (ab) => {
        const resolvedIds = (
          await db.question_attempts.findMany({
            where: { is_correct: true, cycle_submissions: { attempt_block_id: ab.attempt_block_id } },
            select: { question_id: true },
          })
        ).map((q) => q.question_id);

        return {
          attempt_block_id: ab.attempt_block_id,
          block_id: ab.block_id,
          cycle_count: ab.cycle_count,
          elapsed_seconds: ab.elapsed_seconds,
          cleared_at: ab.cleared_at,
          question_type: ab.question_blocks.question_types,
          questions: ab.question_blocks.questions.map((q) => ({
            question_id: q.question_id,
            question_order: q.question_order,
            question_text: q.question_text,
            correct_answer: q.correct_answer,
            resolved: resolvedIds.includes(q.question_id),
            question_evidence: q.question_evidence,
            question_acceptable_answers: q.question_acceptable_answers,
          })),
          level_1_hint: { unlocked: false },
          level_2_hints: [] as { question_id: string; unlocked: boolean }[],
        };
      })
    );

    res.status(200).json({
      data: {
        attempt_id: attempt.attempt_id,
        status: attempt.status,
        student_id: attempt.student_id,
        passages: attempt.attempt_passages.map((ap) => ({
          passage_id: ap.passage_id,
          passage_order: ap.passage_order,
          title: ap.passages.title,
          source: ap.passages.source,
        })),
        blocks: blocksWithState,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/attempts
 * UC1: Select Passage(s). Initialises attempt, attempt_passages, and a zero-state
 * attempt_block for every question_block in the selected passage(s).
 */
router.post('/', requireAuth, requireRole('student'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { passage_ids } = req.body;

    if (!Array.isArray(passage_ids) || passage_ids.length === 0) {
      return res.status(400).json({ error: 'ValidationError', message: 'passage_ids must be a non-empty array.' });
    }

    const validPassages = await db.passages.findMany({
      where: { passage_id: { in: passage_ids }, deleted_at: null },
      include: { question_blocks: true },
    });

    const foundIds = new Set(validPassages.map((p) => p.passage_id));
    const missing = passage_ids.filter((id: string) => !foundIds.has(id));

    // UC1 3a: exclude passages with no questions (data integrity), notify rather than fail outright.
    const emptyPassages = validPassages.filter((p) => p.question_blocks.length === 0);
    const usablePassages = validPassages.filter((p) => p.question_blocks.length > 0);

    if (usablePassages.length === 0) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'None of the selected passages could be loaded (missing or have no questions).',
        missing_passage_ids: missing,
        empty_passage_ids: emptyPassages.map((p) => p.passage_id),
      });
    }

    const attempt = await db.$transaction(async (tx) => {
      const created = await tx.attempts.create({
        data: { student_id: req.user!.id },
      });

      // Preserve the order the student selected them in (UC1 2a).
      await tx.attempt_passages.createMany({
        data: usablePassages.map((p, index) => ({
          attempt_id: created.attempt_id,
          passage_id: p.passage_id,
          passage_order: passage_ids.indexOf(p.passage_id) + 1 || index + 1,
        })),
      });

      const allBlocks = usablePassages.flatMap((p) => p.question_blocks);
      await tx.attempt_blocks.createMany({
        data: allBlocks.map((b) => ({
          attempt_id: created.attempt_id,
          block_id: b.block_id,
        })),
      });

      return created;
    });

    res.status(201).json({
      data: { attempt_id: attempt.attempt_id, status: attempt.status },
      warnings: {
        excluded_missing: missing,
        excluded_empty: emptyPassages.map((p) => p.passage_id),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/attempts/:attemptId/blocks/:blockId/cycles
 * UC2: Attempt Question — one cycle submission over the block's currently unresolved questions.
 */
router.post(
  '/:attemptId/blocks/:blockId/cycles',
  requireAuth,
  requireRole('student'),
  async (req: Request<{ attemptId: string; blockId: string }>, res: Response, next: NextFunction) => {
    try {
      const { attemptId, blockId } = req.params;
      const { answers, elapsed_seconds } = req.body;

      if (!Array.isArray(answers) || answers.length === 0) {
        return res.status(400).json({ error: 'ValidationError', message: 'answers must be a non-empty array.' });
      }
      if (typeof elapsed_seconds !== 'number' || elapsed_seconds < 0) {
        return res.status(400).json({ error: 'ValidationError', message: 'elapsed_seconds must be a non-negative number.' });
      }


      const block = await db.attempt_blocks.findFirst({
        where: { attempt_id: attemptId, block_id: blockId },
        include: {
          attempts: true,
          question_blocks: { include: { questions: { include: { question_acceptable_answers: true } } } },
        },
      });

      if (!block) {
        return res.status(404).json({ error: 'NotFound', message: 'Attempt block not found.' });
      }
      if (block.attempts.student_id !== req.user!.id) {
        return res.status(403).json({ error: 'Forbidden', message: 'This attempt does not belong to you.' });
      }
      if (block.attempts.status === 'submitted') {
        return res.status(409).json({ error: 'Conflict', message: 'This attempt has already been submitted.' });
      }
      if (block.cleared_at) {
        return res.status(409).json({ error: 'Conflict', message: 'This block is already cleared and closed to further cycles.' });
      }

      // Determine which questions in this block are already resolved (correctly answered in a prior cycle).
      const priorCorrect = await db.question_attempts.findMany({
        where: { is_correct: true, cycle_submissions: { attempt_block_id: block.attempt_block_id } },
        select: { question_id: true },
      });
      const resolvedIds = new Set(priorCorrect.map((q) => q.question_id));
      const unresolvedQuestions = block.question_blocks.questions.filter((q) => !resolvedIds.has(q.question_id));
      const unresolvedIds = new Set(unresolvedQuestions.map((q) => q.question_id));

      // Reject answers for questions that aren't actually unresolved (already correct or not in this block).
      const invalidAnswer = answers.find((a: { question_id: string }) => !unresolvedIds.has(a.question_id));
      if (invalidAnswer) {
        return res.status(400).json({
          error: 'ValidationError',
          message: `Question ${invalidAnswer.question_id} is not an unresolved question in this block.`,
        });
      }

      const cycleCount = await db.cycle_submissions.count({ where: { attempt_block_id: block.attempt_block_id } });
      const cycleNumber = cycleCount + 1;

      const result = await db.$transaction(async (tx) => {
        const cycle = await tx.cycle_submissions.create({
          data: { attempt_block_id: block.attempt_block_id, cycle_number: cycleNumber, elapsed_seconds },
        });

        const feedback: { question_id: string; is_correct: boolean }[] = [];

        for (const a of answers as { question_id: string; submitted_answer: string }[]) {
          const question = unresolvedQuestions.find((q) => q.question_id === a.question_id)!;
          const acceptable = question.question_acceptable_answers.map((x) => x.acceptable_text);
          const correct = isAnswerCorrect(a.submitted_answer, question.correct_answer, acceptable);

          await tx.question_attempts.create({
            data: {
              cycle_submission_id: cycle.cycle_submission_id,
              question_id: a.question_id,
              submitted_answer: a.submitted_answer,
              is_correct: correct,
            },
          });

          feedback.push({ question_id: a.question_id, is_correct: correct });
        }

        const nowResolvedIds = new Set([...resolvedIds, ...feedback.filter((f) => f.is_correct).map((f) => f.question_id)]);
        const allResolved = block.question_blocks.questions.every((q) => nowResolvedIds.has(q.question_id));

        const updated = await tx.attempt_blocks.update({
          where: { attempt_block_id: block.attempt_block_id },
          data: {
            cycle_count: cycleNumber,
            elapsed_seconds: { increment: elapsed_seconds },
            ...(allResolved ? { cleared_at: new Date() } : {}),
          },
        });

        return { cycle, feedback, updated, allResolved };
      });

      // Gate checks — Phase C
      const l1Unlocked = checkLevel1Threshold(result.updated);
      const resolvedAfterCycle = new Set([
        ...resolvedIds,
        ...result.feedback.filter((f) => f.is_correct).map((f) => f.question_id),
      ]);
      const level2Hints = block.question_blocks.questions.map((q) => ({
        question_id: q.question_id,
        unlocked: checkLevel2Threshold(result.updated, {
          question_id: q.question_id,
          resolved: resolvedAfterCycle.has(q.question_id),
        }),
      }));

      res.status(200).json({
        data: {
          cycle_number: result.cycle.cycle_number,
          feedback: result.feedback,
          block_cleared: result.allResolved,
          cycle_count: result.updated.cycle_count,
          elapsed_seconds: result.updated.elapsed_seconds,
          level_1_hint: { unlocked: l1Unlocked },
          level_2_hints: level2Hints,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;