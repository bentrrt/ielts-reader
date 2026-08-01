import { api } from './request';

export interface Level1Hint {
  text: string;
  search_category: string;
}

export interface Level2Hint {
  paragraphs: { paragraph_id: string; paragraph_number: number }[];
}

export async function getLevel1Hint(
  token: string,
  attemptId: string,
  blockId: string,
): Promise<Level1Hint> {
  const res = await api<{ data: Level1Hint }>(
    `/api/attempts/${attemptId}/blocks/${blockId}/level-1-hint`,
    { token },
  );
  return res.data;
}

export async function getLevel2Hint(
  token: string,
  attemptId: string,
  blockId: string,
  questionId: string,
): Promise<Level2Hint> {
  const res = await api<{ data: Level2Hint }>(
    `/api/attempts/${attemptId}/blocks/${blockId}/questions/${questionId}/level-2-hint`,
    { token },
  );
  return res.data;
}
