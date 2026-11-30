const { Library } = require('../backend/library.cjs');
const { batch, backfillCovers } = require('../backend/metadata.cjs');

async function main() {
  const library = new Library();
  try {
    library.seed();
    if (process.argv.includes('--covers')) {
      await backfillCovers(library, (title, status) => console.log(`${status} · ${title}`));
      return;
    }
    const result = await batch(library, ({ done, total, status, title, errorDetail }) => {
      console.log(`[${done}/${total}] ${status} · ${title}${errorDetail ? ' · ' + errorDetail : ''}`);
    });
    console.log(JSON.stringify(result));
  } finally {
    library.db.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
