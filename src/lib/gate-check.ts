import { db } from '../config/db';
import { SEARCH_CATEGORIES, LEVEL_1_HINT_TEXT, isValidSearchCategory, type SearchCategory } from '../constants/search-categories';

interface BlockState {
  cycle_count: number;
  cleared_at: Date | null;
  elapsed_seconds: number;
}

interface QuestionState {
  question_id: string;
  resolved: boolean;
}

const L1_MIN_SECONDS = 60;
const L2_MIN_SECONDS = 90;

export function checkLevel1Threshold(block: BlockState): boolean {
  return block.cycle_count >= 2 && block.cleared_at === null && block.elapsed_seconds >= L1_MIN_SECONDS;
}

export function checkLevel2Threshold(block: BlockState, question: QuestionState): boolean {
  return block.cycle_count >= 3 && !question.resolved && checkLevel1Threshold(block) && block.elapsed_seconds >= L2_MIN_SECONDS;
}

export async function getHintState(attemptBlockId: string) {
  const block = await db.attempt_blocks.findUnique({
    where: { attempt_block_id: attemptBlockId },
    select: {
      cycle_count: true,
      cleared_at: true,
      question_blocks: {
        select: {
          question_types: { select: { search_category: true } },
        },
      },
    },
  });
  if (!block) return null;

  const resolved = await db.question_attempts.findMany({
    where: { is_correct: true, cycle_submissions: { attempt_block_id: attemptBlockId } },
    select: { question_id: true },
  });
  const resolvedIds = new Set(resolved.map((r) => r.question_id));

  const l1Unlocked = checkLevel1Threshold(block);
  const searchCategory = block.question_blocks.question_types.search_category;

  return {
    level_1_unlocked: l1Unlocked,
    search_category: isValidSearchCategory(searchCategory) ? searchCategory : null,
    level_1_text: l1Unlocked && isValidSearchCategory(searchCategory)
      ? LEVEL_1_HINT_TEXT[searchCategory as SearchCategory]
      : null,
    resolved_ids: [...resolvedIds],
    cycle_count: block.cycle_count,
    cleared: block.cleared_at !== null,
  };
}

export async function logHintEvent(
  attemptBlockId: string,
  level: 'level_1' | 'level_2',
  questionId: string | null = null,
) {
  await db.hint_events.create({
    data: {
      attempt_block_id: attemptBlockId,
      question_id: questionId,
      level,
      status: 'shown',
      shown_at: new Date(),
    },
  });
}
