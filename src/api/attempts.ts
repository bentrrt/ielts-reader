import { api } from './request';

export interface CycleFeedback {
  question_id: string;
  is_correct: boolean;
}

export interface CycleResult {
  cycle_number: number;
  cycle_count: number;
  block_cleared: boolean;
  elapsed_seconds: number;
  feedback: CycleFeedback[];
  level_1_hint: { unlocked: boolean };
  level_2_hints: { question_id: string; unlocked: boolean }[];
}

export interface AttemptQuestion {
  question_id: string;
  question_order: number;
  question_text: string;
  correct_answer: string;
  answer_format: string;
  resolved: boolean;
  question_evidence: { paragraphs: { paragraph_id: string; paragraph_number: number } }[];
  question_acceptable_answers: { acceptable_text: string }[];
}

export interface AttemptBlock {
  attempt_block_id: string;
  block_id: string;
  cycle_count: number;
  elapsed_seconds: number;
  cleared_at: string | null;
  question_type: { name: string; search_category: string };
  questions: AttemptQuestion[];
  level_1_hint: { unlocked: boolean };
  level_2_hints: { question_id: string; unlocked: boolean }[];
}

export interface AttemptState {
  attempt_id: string;
  status: string;
  student_id: string;
  created_at: string;
  passages: { passage_id: string; passage_order: number; title: string; source: string | null }[];
  blocks: AttemptBlock[];
}

export async function createAttempt(token: string, passageIds: string[]): Promise<{ attempt_id: string }> {
  const res = await api<{ data: { attempt_id: string } }>('/api/attempts', {
    token,
    method: 'POST',
    body: JSON.stringify({ passage_ids: passageIds }),
  });
  return res.data;
}

export async function getAttempt(id: string, token: string): Promise<AttemptState> {
  const res = await api<{ data: AttemptState }>(`/api/attempts/${id}`, { token });
  return res.data;
}

export async function submitCycle(
  token: string,
  attemptId: string,
  blockId: string,
  answers: { question_id: string; submitted_answer: string }[],
  elapsedSeconds: number,
): Promise<CycleResult> {
  const res = await api<{ data: CycleResult }>(
    `/api/attempts/${attemptId}/blocks/${blockId}/cycles`,
    {
      token,
      method: 'POST',
      body: JSON.stringify({ answers, elapsed_seconds: elapsedSeconds }),
    },
  );
  return res.data;
}
