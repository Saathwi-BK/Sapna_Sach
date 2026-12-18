// Seller "Today" card (Addendum F12; features 10, 14, 33, 34, 67): up to 3 small tasks from fixed rules.
// No AI call, so it is free and fast. A task disappears by itself once its data exists.
// "route" is a screen path in Part 1's app (feat/frontend-mvp). Part 3 tasks such as
// "reply to messages" come from Part 3; Part 1 can merge both lists and still show at most 3.
import { route, myShop } from '../lib.ts';
import { setupStatus } from './setup.ts';

export interface TodayTask { key: string; route: string; title: string; done: false }
const SETUP_SCREENS: Record<string, string> = { language: '/welcome', basics: '/onboarding/profile', shop: '/onboarding/shop' };
const PLATFORM: Record<string, string> = { whatsapp_business: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', google_business: 'Google Business' };

export const todayRoutes = [
  route({ method: 'get', path: '/today', features: [10, 14, 33, 34, 67], summary: 'Seller Today card: at most 3 small tasks, each with the screen to open',
    sample: { tasks: [{ key: 'festival-offer', route: '/me/ads/festival', title: 'Make your Pongal offer poster', done: false }, { key: 'add-photo', route: '/me/shop', title: 'Add a photo of your best item', done: false }, { key: 'share-qr', route: '/me/share', title: 'Share your shop card on WhatsApp', done: false }] },
    handler: async ({ deps, user }) => {
      const db = deps.db, tasks: TodayTask[] = [];
      const add = (key: string, path: string, title: string) => { if (tasks.length < 3 && !tasks.some(t => t.key === key)) tasks.push({ key, route: path, title, done: false }); };

      // 1. Unfinished required setup comes first.
      const setup = await setupStatus(db, user.id);
      const needed = setup.steps.find(s => !s.done && !s.optional);
      if (needed) add('finish-setup', SETUP_SCREENS[needed.key] ?? '/me', `Finish setting up: ${needed.title}`);
      const [u] = await db.query<{ user_type: string | null }>('select user_type from build_users where id=$1', [user.id]);
      if (u?.user_type === 'buyer') return { tasks };

      const shop = await myShop(db, user.id);
      // 2. An approved post whose time has come.
      const [post] = await db.query<{ id: string; platform: string }>(`select id, data->>'platform' as platform from build_items where user_id=$1 and kind='social_post'
        and data->>'status'='approved' and (data->>'scheduledAt')::timestamptz <= now() order by data->>'scheduledAt' limit 1`, [user.id]);
      if (post) add('share-post', '/me/ads', `Share your ${PLATFORM[post.platform] ?? 'social'} post`);
      // 3. A festival in the next 14 days and no ad made in the last 7 days.
      if (shop) {
        const [fest] = await db.query<{ name: string }>(`select name from build_festivals where date between current_date and current_date + 14
          and (categories = '{}' or $1 = any(categories)) order by date limit 1`, [shop.category]);
        const [recentAd] = await db.query(`select 1 from build_items where user_id=$1 and kind='ad' and created_at > now() - interval '7 days' limit 1`, [user.id]);
        if (fest && !recentAd) add('festival-offer', '/me/ads/festival', `Make your ${fest.name} offer poster`);
        // 4. Fewer than 3 items listed.
        const [{ n }] = await db.query<{ n: number }>(`select count(*)::int as n from build_items where user_id=$1 and kind='listing'`, [user.id]);
        if (n < 3) add('add-photo', '/me/shop', n === 0 ? 'Add a photo of your best item' : 'Add one more item to your shop');
      }
      // 5. An open weekly goal from the growth coach.
      const [goal] = await db.query<{ goal: string }>(`select data->>'goal' as goal from build_items where user_id=$1 and kind='goal' and data->>'done'='false' order by created_at desc limit 1`, [user.id]);
      if (goal?.goal) add('coach-goal', '/me/health', goal.goal);
      // 6. The next open step of the start plan.
      const [step] = await db.query<{ key: string; title: string }>(`select step_key as key, title from build_progress where user_id=$1 and status<>'done' order by position limit 1`, [user.id]);
      if (step) add('plan-step', `/start/plan/${encodeURIComponent(step.key)}`, step.title);
      // 7. Shop page: publish it, then share it.
      if (shop) {
        const [page] = await db.query('select 1 from build_shop_pages where user_id=$1', [user.id]);
        if (!page) add('publish-page', '/me/shop', 'Publish your free shop page');
        else add('share-qr', '/me/share', 'Share your shop card on WhatsApp');
      }
      return { tasks };
    } }),
];
