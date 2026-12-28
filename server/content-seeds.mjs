/**
 * One-time content changes. Each seed runs once, in a transaction with its
 * marker in content_seeds, so later edits made in the editor are never replaced.
 */
import { pool } from './db.mjs';
import { caseStudyDrafts } from './case-study-drafts.mjs';

const SEEDS = {
  // Stars for the home launcher's first "Selected projects".
  'home-selected-projects': async client => {
    await client.query('UPDATE projects SET featured = true WHERE id = ANY($1)', [[
      'ekatena-mt10k9vh', 'next-mt3mnai5' /* Squid */, 'boletico-mt11csyx', 'mothership-mt3mc1pa',
      'atentu-mt3jkxq3', 'ticktacktock-mt23aeoh', 'magmaconf-mtlx3b8p',
    ]]);
  },
  // Fill the first two case studies, only while they are still empty.
  'first-case-studies': async client => {
    for (const draft of caseStudyDrafts) {
      const { id, content_blocks, ...fields } = draft;
      const columns = Object.keys(fields);
      await client.query(
        `UPDATE projects SET ${columns.map((column, i) => `${column} = $${i + 3}`).join(', ')},
                content_blocks = $2, updated_at = NOW()
         WHERE id = $1 AND content_blocks = '[]'::jsonb AND COALESCE(description, '') = ''`,
        [id, JSON.stringify(content_blocks), ...Object.values(fields)],
      );
    }
  },
};

export async function runContentSeeds() {
  const client = await pool.connect();
  try {
    for (const [id, run] of Object.entries(SEEDS)) {
      await client.query('BEGIN');
      try {
        const claimed = await client.query(
          'INSERT INTO content_seeds (id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id', [id],
        );
        if (claimed.rowCount) await run(client);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    client.release();
  }
}
