import type { ContactPhoneLookup } from "./sharedTableAdapters";

/**
 * The one place that connects Part 2's real `getContactPhone`.
 *
 * Part 2's function lives in backend/shared/src/contact.ts, which is not on
 * this branch yet. After Part 2's branch is merged, replace this file with:
 *
 *   import { getContactPhone } from "../../../../shared/src/contact";
 *   export const partTwoContactPhone: ContactPhoneLookup | undefined = getContactPhone;
 *
 * Until then it is undefined, so no phone number is ever shared when
 * USE_SHARED_TABLES=true (safe default).
 */
export const partTwoContactPhone: ContactPhoneLookup | undefined = undefined;
