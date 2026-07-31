import 'dotenv/config';
import { db } from '../config/db'

const full = await db.passages.findUnique({
  where: { passage_id: '00000000-0000-0000-0000-000000001001' },
  include: {
    paragraphs: true,
    question_blocks: { include: { questions: true } },
  },
});

console.log('paragraphs:', full?.paragraphs.length);
console.log('blocks:', full?.question_blocks.length);
full?.question_blocks.forEach(b =>
  console.log(`  block ${b.block_order}: ${b.questions.length} questions`)
);