import { api } from './request';

export interface PassageSummary {
  passage_id: string;
  title: string;
  source: string | null;
  created_at: string;
  _count: { question_blocks: number };
}

export interface Paragraph {
  paragraph_id: string;
  passage_id: string;
  paragraph_number: number;
  content: string;
}

export interface Question {
  question_id: string;
  question_text: string;
  correct_answer: string;
  question_order: number;
  answer_format: string;
  question_evidence: { paragraphs: { paragraph_id: string; paragraph_number: number } }[];
  question_acceptable_answers: { acceptable_text: string }[];
}

export interface QuestionBlock {
  block_id: string;
  block_order: number;
  question_types: { name: string; search_category: string };
  questions: Question[];
}

export interface PassageDetail {
  passage_id: string;
  title: string;
  source: string | null;
  paragraphs: Paragraph[];
  question_blocks: QuestionBlock[];
}

export async function getPassages(token: string): Promise<PassageSummary[]> {
  const res = await api<{ data: PassageSummary[] }>('/api/passages', { token });
  return res.data;
}

export async function getPassage(id: string, token: string): Promise<PassageDetail> {
  const res = await api<{ data: PassageDetail }>(`/api/passages/${id}`, { token });
  return res.data;
}

export async function createPassage(
  token: string,
  data: { title: string; source?: string; paragraphs: { paragraph_number: number; content: string }[] },
): Promise<PassageDetail> {
  const res = await api<{ data: PassageDetail }>('/api/passages', { token, method: 'POST', body: JSON.stringify(data) });
  return res.data;
}

export async function updatePassage(
  token: string,
  id: string,
  data: { title: string; source?: string; paragraphs?: { paragraph_number: number; content: string }[] },
): Promise<void> {
  await api(`/api/passages/${id}`, { token, method: 'PUT', body: JSON.stringify(data) });
}

export async function deletePassage(token: string, id: string): Promise<void> {
  await api(`/api/passages/${id}`, { token, method: 'DELETE' });
}
