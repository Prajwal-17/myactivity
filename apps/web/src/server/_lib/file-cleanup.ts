export async function cleanTaskFiles(
  db: D1Database,
  files: R2Bucket,
  owner: string,
) {
  try {
    const { results } = await db
      .prepare(
        'SELECT object_key FROM file_cleanup WHERE user_id = ? LIMIT 100',
      )
      .bind(owner)
      .all<{ object_key: string }>();
    if (results.length === 0) return;
    await files.delete(results.map((row) => row.object_key));
    await db.batch(
      results.map((row) =>
        db
          .prepare(
            'DELETE FROM file_cleanup WHERE user_id = ? AND object_key = ?',
          )
          .bind(owner, row.object_key),
      ),
    );
  } catch {
    // Keep the jobs for the next authenticated sync or deletion.
  }
}
