// SHARED ITEM 4: a seller's phone for Call / WhatsApp. Written by Part 2, called by Part 3.
// Agreed with Part 3 on 18 Dec 2026: the phone is shared ONLY if the owner turned it on.
import type { Db } from './db.ts';

/**
 * Returns the user's phone in E.164 form (for example "+919876543210"), or null.
 *
 * Returns null when ANY of these is true:
 * - the user does not exist, or deleted their account
 * - the user has no phone, or never verified it with an OTP
 * - the user has no shop, or the shop is deleted
 * - the owner has not turned on "show my phone" (show_contact) on their shop page
 *
 * Never cache the result: the owner can turn sharing off at any time.
 * Prisma users can pass: { query: (sql, params = []) => prisma.$queryRawUnsafe(sql, ...params) }
 */
export async function getContactPhone(db: Db, userId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const [r] = await db.query<{ phone: string }>(
    `select u.phone
       from build_users u
       join shops s on s."ownerId" = u.id and s.status <> 'deleted'
       join build_shop_pages p on p.shop_id = s.id and p.show_contact = true
      where u.id = $1 and u.phone is not null and u.phone_verified_at is not null`,
    [userId]);
  return r?.phone ?? null;
}
