import type { Deps } from '../lib.ts';

export async function deleteAccount(d: Deps, userId: string) {
  const files = await d.db.query<{ path: string; public: boolean }>('select path, public from build_files where user_id=$1', [userId]);
  // Remove stored files first: if this fails, records remain and the request can be retried.
  for (const f of files) await d.storage.remove(f.path, f.public);
  // The shops row stays as a scrubbed tombstone because Part 3 may refer to its id.
  await d.db.query(`update shops set status='deleted', name='Deleted shop', description='', category='deleted', languages='{}',
    "approxLat"=null, "approxLng"=null, "approxAreaName"=null, "verificationLevel"=0, badges='[]' where "ownerId"=$1`, [userId]);
  await d.db.query('delete from build_otps where phone=(select phone from build_users where id=$1)', [userId]);
  await d.db.query('delete from build_users where id=$1', [userId]); // other build_ rows cascade
}
