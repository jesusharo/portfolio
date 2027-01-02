/**
 * One-time content changes. Each seed runs once, in a transaction with its
 * marker in content_seeds, so later edits made in the editor are never replaced.
 */
import { pool } from './db.mjs';
import { caseStudyDrafts } from './case-study-drafts.mjs';
import { INITIAL_CUBE_FACES } from './cube-faces.mjs';

const SEEDS = {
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
  'initial-cube-faces': async client => {
    for (const [face, slugs] of Object.entries(INITIAL_CUBE_FACES)) {
      await client.query(
        `UPDATE projects SET cube_face = $1 WHERE type = 'ui_project' AND slug = ANY($2)`,
        [face, slugs],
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
