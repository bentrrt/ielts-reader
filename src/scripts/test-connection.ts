import 'dotenv/config';
import { db } from '../config/db'

async function main() {
  const passages = await db.passages.findMany({take : 5});
  console.log(passages)
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });