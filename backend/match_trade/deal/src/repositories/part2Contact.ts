import type { ContactPhoneLookup } from "./sharedTableAdapters";

/**
 * Part 2's contact rule (backend/shared/src/contact.ts `getContactPhone`), used by Half B.
 *
 * It is copied here, not imported: Half B builds only its own src/ folder (tsconfig rootDir
 * and the Dockerfile), so a file outside it cannot be imported. KEEP THIS QUERY THE SAME
 * AS PART 2's. If Part 2 changes its rule, change this too.
 *
 * Returns the phone only when ALL are true: the user exists, has a phone verified by OTP,
 * has a shop that is not deleted, and turned on "show my phone" (show_contact). Never cached.
 */
export const partTwoContactPhone: ContactPhoneLookup = async (db, userId) => {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const [row] = await db.query<{ phone: string }>(
    `select u.phone
       from build_users u
       join shops s on s."ownerId" = u.id and s.status <> 'deleted'
       join build_shop_pages p on p.shop_id = s.id and p.show_contact = true
      where u.id::text = $1 and u.phone is not null and u.phone_verified_at is not null`,
    [userId],
  );
  return row?.phone ?? null;
};
