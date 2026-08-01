import 'dotenv/config';
import { db } from '../src/config/db';

const questionTypes = [
  // Strictly sequential
  { question_type_id: '00000000-0000-0000-0000-000000000101', name: 'Multiple Choice', search_category: 'strictly_sequential' },
  { question_type_id: '00000000-0000-0000-0000-000000000102', name: 'True/False/Not Given', search_category: 'strictly_sequential' },
  { question_type_id: '00000000-0000-0000-0000-000000000103', name: 'Yes/No/Not Given', search_category: 'strictly_sequential' },
  { question_type_id: '00000000-0000-0000-0000-000000000104', name: 'Matching Sentence Endings', search_category: 'strictly_sequential' },
  { question_type_id: '00000000-0000-0000-0000-000000000105', name: 'Sentence Completion', search_category: 'strictly_sequential' },
  { question_type_id: '00000000-0000-0000-0000-000000000106', name: 'Short-Answer Questions', search_category: 'strictly_sequential' },
  // Locally grouped, not strictly sequential
  { question_type_id: '00000000-0000-0000-0000-000000000201', name: 'Summary Completion', search_category: 'locally_grouped' },
  { question_type_id: '00000000-0000-0000-0000-000000000202', name: 'Notes Completion', search_category: 'locally_grouped' },
  { question_type_id: '00000000-0000-0000-0000-000000000203', name: 'Table Completion', search_category: 'locally_grouped' },
  { question_type_id: '00000000-0000-0000-0000-000000000204', name: 'Flow-chart Completion', search_category: 'locally_grouped' },
  { question_type_id: '00000000-0000-0000-0000-000000000205', name: 'Diagram Label Completion', search_category: 'locally_grouped' },
  // Whole-passage search
  { question_type_id: '00000000-0000-0000-0000-000000000301', name: 'Matching Information', search_category: 'whole_passage_search' },
  { question_type_id: '00000000-0000-0000-0000-000000000302', name: 'Matching Headings', search_category: 'whole_passage_search' },
  { question_type_id: '00000000-0000-0000-0000-000000000303', name: 'Matching Features', search_category: 'whole_passage_search' },
];

async function main() {
  for (const qt of questionTypes) {
    await db.question_types.upsert({
      where: { question_type_id: qt.question_type_id },
      update: { name: qt.name, search_category: qt.search_category },
      create: qt,
    });
  }
  console.log(`Seeded ${questionTypes.length} question types.`);
}

main().finally(() => db.$disconnect());