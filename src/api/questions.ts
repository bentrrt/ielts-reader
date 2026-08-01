import { api } from './request';

export interface QuestionType {
  question_type_id: string;
  name: string;
  search_category: string;
}

export interface CreatedQuestion {
  question_id: string;
  block_id: string;
  question_text: string;
  correct_answer: string;
  question_order: number;
  question_evidence: { paragraphs: { paragraph_id: string; paragraph_number: number } }[];
  question_acceptable_answers: { acceptable_text: string }[];
}

export async function getQuestionTypes(token: string): Promise<QuestionType[]> {
  const res = await api<{ data: QuestionType[] }>('/api/question-types', { token });
  return res.data;
}

export async function createQuestion(
  token: string,
  data: {
    passage_id: string;
    question_type_id: string;
    question_text: string;
    correct_answer: string;
    evidence_paragraph_ids: string[];
    acceptable_answers?: string[];
    answer_format?: string;
  },
): Promise<CreatedQuestion> {
  const res = await api<{ data: CreatedQuestion }>('/api/questions', { token, method: 'POST', body: JSON.stringify(data) });
  return res.data;
}

export async function updateQuestion(
  token: string,
  id: string,
  data: {
    question_text: string;
    correct_answer: string;
    acceptable_answers?: string[];
    evidence_paragraph_ids?: string[];
  },
): Promise<void> {
  await api(`/api/questions/${id}`, { token, method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteQuestion(token: string, id: string): Promise<void> {
  await api(`/api/questions/${id}`, { token, method: 'DELETE' });
}
