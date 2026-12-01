const { Library } = require('../backend/library.cjs');
const { enrich } = require('../backend/catalog.cjs');
const { refreshTitleNames } = require('../backend/metadata.cjs');

const library = new Library();
library.seed();
const refresh = process.argv.includes('--titles') ? refreshTitleNames(library) : enrich(library, { force: process.argv.includes('--refresh'), ggOnly: process.argv.includes('--ggbases'), notify: ({ done, total, title, status }) => {
  console.log(`[${done}/${total}] ${title} · ${status}`);
} });
refresh.then(summary => console.log(JSON.stringify(summary)))
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => library.db.close());
