import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

/**
 * POST /api/questions
 * Creates a question, auto-grouping it into a question_block by (passage_id, question_type_id),
 * and attaches evidence paragraph(s). UC9.
 */
router.post('/', requireAuth, requireRole('admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      passage_id,
      question_type_id,
      question_text,
      correct_answer,
      evidence_paragraph_ids,
      acceptable_answers, // optional string[]
      answer_format,       // optional, defaults to schema default
    } = req.body;

    if (!passage_id || !question_type_id || !question_text || !correct_answer) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'passage_id, question_type_id, question_text, and correct_answer are required.',
      });
    }
    if (!Array.isArray(evidence_paragraph_ids) || evidence_paragraph_ids.length === 0) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'At least one evidence_paragraph_id is required (UC4 depends on this).',
      });
    }

    // Validate the question type actually exists before touching anything else.
    const questionType = await db.question_types.findUnique({ where: { question_type_id } });
    if (!questionType) {
      return res.status(400).json({ error: 'ValidationError', message: 'Unrecognised question_type_id.' });
    }

    // Validate the evidence paragraphs belong to this passage (prevents cross-passage mistakes).
    const paragraphs = await db.paragraphs.findMany({
      where: { paragraph_id: { in: evidence_paragraph_ids }, passage_id },
    });
    if (paragraphs.length !== evidence_paragraph_ids.length) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'One or more evidence_paragraph_ids do not belong to the specified passage.',
      });
    }

    const question = await db.$transaction(async (tx) => {
      // Find existing block for this (passage, question_type); create if it's the first of its kind.
      let block = await tx.question_blocks.findFirst({
        where: { passage_id, question_type_id },
      });

      if (!block) {
        const maxOrder = await tx.question_blocks.aggregate({
          where: { passage_id },
          _max: { block_order: true },
        });
        block = await tx.question_blocks.create({
          data: {
            passage_id,
            question_type_id,
            block_order: (maxOrder._max.block_order ?? 0) + 1,
            ...(answer_format ? { answer_format } : {}),
          },
        });
      }

      const maxQuestionOrder = await tx.questions.aggregate({
        where: { block_id: block.block_id },
        _max: { question_order: true },
      });

      const created = await tx.questions.create({
        data: {
          block_id: block.block_id,
          created_by_admin_id: req.user!.id,
          question_text,
          correct_answer,
          question_order: (maxQuestionOrder._max.question_order ?? 0) + 1,
          question_evidence: {
            create: evidence_paragraph_ids.map((paragraph_id: string) => ({ paragraph_id })),
          },
          ...(Array.isArray(acceptable_answers) && acceptable_answers.length > 0
            ? {
                question_acceptable_answers: {
                  create: acceptable_answers.map((acceptable_text: string) => ({ acceptable_text })),
                },
              }
            : {}),
        },
        include: {
          question_evidence: { include: { paragraphs: true } },
          question_acceptable_answers: true,
          question_blocks: true,
        },
      });

      return created;
    });

    res.status(201).json({ data: question });
  } catch (error) {
    next(error);
  }
});

export default router;