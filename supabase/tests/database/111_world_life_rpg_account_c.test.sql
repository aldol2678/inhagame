-- Life RPG on the account (stage C). Synthetic accounts; the gate is opened inside this transaction only.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values
 ('a1110000-0000-4000-8000-000000000001','authenticated','authenticated','life-a@example.test',now(),false),
 ('a1110000-0000-4000-8000-000000000002','authenticated','authenticated','life-b@example.test',now(),false),
 ('a1110000-0000-4000-8000-000000000003','authenticated','authenticated',null,null,true),
 ('a1110000-0000-4000-8000-000000000004','authenticated','authenticated','life-ban@example.test',now(),false);
insert into public.profiles(user_id,nickname,is_banned) values
 ('a1110000-0000-4000-8000-000000000001','생활A',false), ('a1110000-0000-4000-8000-000000000002','생활B',false),
 ('a1110000-0000-4000-8000-000000000003','생활손님',false), ('a1110000-0000-4000-8000-000000000004','생활정지',true);
create function pg_temp.a() returns uuid language sql immutable as $$ select 'a1110000-0000-4000-8000-000000000001'::uuid $$;
create function pg_temp.r(n integer) returns uuid language sql immutable as $$ select ('c1110000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.t(s numeric) returns timestamptz language sql immutable as $$ select timestamptz '2027-01-04 10:00:00+09' + s * interval '1 second' $$; -- a Monday
create function pg_temp.act(n integer, kind text, payload jsonb, s numeric) returns jsonb language sql as $$ select private.world_life_rpg_act_v1(pg_temp.a(), pg_temp.r(n), kind, payload, pg_temp.t(s)) $$;
create function pg_temp.sell(n integer, item text, quantity integer, s numeric, version integer default 1) returns jsonb language sql as
 $$ select private.world_life_rpg_sell_v1(pg_temp.a(), pg_temp.r(n), 'shop.life_workshop_buyer', item, quantity, version, pg_temp.t(s)) $$;
create function pg_temp.has(item text) returns integer language sql as $$ select private.world_life_rpg_held_v1(pg_temp.a(), item) $$;
create function pg_temp.coins() returns bigint language sql as $$ select coalesce((select balance from private.world_wallets where user_id = pg_temp.a() and currency_id = 'currency.induck_coin'), 0) $$;
create function pg_temp.give(item text, n integer, key text) returns void language sql as $$ select private.world_inventory_grant_v1(pg_temp.a(), item, n, 'SYSTEM', 'life.test', 'life-test:' || key, null, null) $$;

-- ---- closed, and for whom ----
select is((select (progress_enabled, buying_enabled)::text from private.world_life_rpg_runtime), '(f,f)', 'the stage is closed by default');
select throws_ok($$update private.world_life_rpg_runtime set buying_enabled = true$$, '23514', null, 'coins for goods never open before the progress');
select is((select count(*) from private.world_item_catalog where status = 'COMING_SOON' and item_id in
 ('material.plant_fiber','material.woven_fabric','material.leaf_dye','material.timber','material.iron_hardware','furniture.crafted_fabric_cushion','furniture.crafted_desk_frame')), 7::bigint, 'the new items are on no screen yet');
select ok(not has_function_privilege(r, f, 'execute'), format('%s cannot %s', r, f)) from unnest(array['anon','service_role']) r, unnest(array['public.get_my_world_life_rpg_v1()',
 'public.start_my_world_life_rpg_harvest_v1(uuid,text)','public.act_my_world_life_rpg_v1(uuid,text,jsonb)','public.sell_my_world_life_rpg_item_v1(uuid,text,text,integer,integer)']) f;
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon','authenticated','service_role']) r
  where n.nspname = 'private' and p.proname like 'world\_life\_rpg\_%' and has_function_privilege(r, p.oid, 'execute')), 0::bigint, 'nobody calls the private functions');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon','authenticated','service_role']) r, unnest(array['SELECT','INSERT','UPDATE','DELETE']) p
  where n.nspname = 'private' and c.relkind = 'r' and (c.relname like 'world\_life\_rpg\_%' or c.relname like 'world\_player\_life\_rpg%') and has_table_privilege(r, c.oid, p)), 0::bigint, 'nobody reads or writes the tables directly');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'private' and c.relkind = 'r'
  and (c.relname like 'world\_life\_rpg\_%' or c.relname like 'world\_player\_life\_rpg%') and c.relrowsecurity), 14::bigint, 'every table has RLS on');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1110000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}';
select is(public.get_my_world_life_rpg_v1(), '{"ok":false,"code":"CLOSED"}', 'closed: nothing to read');
select is(public.start_my_world_life_rpg_harvest_v1(pg_temp.r(1), 'gathering.practice_yard.fiber_tuft_01'), '{"ok":false,"code":"CLOSED"}', 'closed: nothing to begin');
select is(public.act_my_world_life_rpg_v1(pg_temp.r(1), 'CRAFT', '{"recipeId":"recipe.plant_fiber_fabric"}'), '{"ok":false,"code":"CLOSED"}', 'closed: nothing to do');
select is(public.sell_my_world_life_rpg_item_v1(pg_temp.r(1), 'shop.life_workshop_buyer', 'material.timber', 1, 1), '{"ok":false,"code":"CLOSED"}', 'closed: nothing to sell');
reset role;
select is((select count(*) from private.world_player_life_rpg), 0::bigint, 'a closed stage leaves no row');
update private.world_life_rpg_runtime set progress_enabled = true;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a1110000-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.get_my_world_life_rpg_v1()$$, '42501', 'PERMANENT_ACCOUNT_REQUIRED', 'a guest has no account to keep it');
select throws_ok($$select public.sell_my_world_life_rpg_item_v1(pg_temp.r(1), 'shop.life_workshop_buyer', 'material.timber', 1, 1)$$, '42501', 'PERMANENT_ACCOUNT_REQUIRED', 'a guest sells nothing');
set local request.jwt.claims = '{"sub":"a1110000-0000-4000-8000-000000000004","role":"authenticated","is_anonymous":false}';
select throws_ok($$select public.act_my_world_life_rpg_v1(pg_temp.r(1), 'GOAL', '{"goal":"FRAME"}')$$, '42501', 'ACCOUNT_UNAVAILABLE', 'a banned account is refused');
set local request.jwt.claims = '{"sub":"a1110000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}';
select is(public.get_my_world_life_rpg_v1() #>> '{state,revision}', '1', 'an account starts with a ledger of its own');
select is(public.get_my_world_life_rpg_v1() #>> '{state,market}', null, 'no buyer while buying is closed');
reset role;

-- ---- gathering ----
select is(private.world_life_rpg_begin_v1(pg_temp.a(), pg_temp.r(10), 'gathering.practice_yard.fiber_tuft_01', pg_temp.t(0)) -> 'attempt' ->> 'holdMs', '1800', 'a harvest begins with the time it takes');
select is(pg_temp.act(10, 'HARVEST', '{"nodeId":"gathering.practice_yard.fiber_tuft_01"}', 1), '{"ok":false,"code":"TOO_EARLY","remainingMs":800}', 'no harvest in less than its time');
select is(private.world_life_rpg_begin_v1(pg_temp.a(), pg_temp.r(10), 'gathering.practice_yard.fiber_tuft_01', pg_temp.t(1)) ->> 'replayed', 'true', 'beginning again does not turn the clock back');
select is(pg_temp.act(10, 'HARVEST', '{"nodeId":"gathering.practice_yard.fiber_tuft_01"}', 1.8) ->> 'ok', 'true', 'then it is theirs');
select is(pg_temp.has('material.plant_fiber'), 1, 'one fibre');
select is(pg_temp.act(10, 'HARVEST', '{"nodeId":"gathering.practice_yard.fiber_tuft_01"}', 1.9) ->> 'replayed', 'true', 'the same harvest again answers with its receipt');
select is(pg_temp.has('material.plant_fiber'), 1, 'and gives nothing more');
select is(private.world_life_rpg_begin_v1(pg_temp.a(), pg_temp.r(11), 'gathering.practice_yard.fiber_tuft_01', pg_temp.t(30)) ->> 'code', 'NODE_EMPTY', 'a cut plant has to grow back');
select is(private.world_life_rpg_begin_v1(pg_temp.a(), pg_temp.r(10), 'gathering.practice_yard.fiber_tuft_02', pg_temp.t(30)) ->> 'code', 'KEY_REUSED', 'a settled key begins no other harvest');
select is(private.world_life_rpg_begin_v1(pg_temp.a(), pg_temp.r(12), 'gathering.practice_yard.fiber_tuft_02', pg_temp.t(31)) ->> 'ok', 'true', 'one device begins');
select is(private.world_life_rpg_begin_v1(pg_temp.a(), pg_temp.r(13), 'gathering.practice_yard.leaf_pile_01', pg_temp.t(32)) ->> 'ok', 'true', 'another device begins');
select is(pg_temp.act(12, 'HARVEST', '{"nodeId":"gathering.practice_yard.fiber_tuft_02"}', 33) ->> 'code', 'ATTEMPT_REPLACED', 'the earlier harvest was called off by that');
select is(pg_temp.act(13, 'HARVEST', '{"nodeId":"gathering.practice_yard.leaf_pile_01"}', 153) ->> 'code', 'ATTEMPT_EXPIRED', 'an open harvest does not wait for ever');
select is(pg_temp.has('material.campus_leaf') + pg_temp.has('material.plant_fiber'), 1, 'what was called off gives nothing');
select is(pg_temp.act(14, 'HARVEST', '{"nodeId":"gathering.practice_yard.fiber_tuft_02"}', 153) ->> 'code', 'ATTEMPT_REPLACED', 'a harvest that never began cannot be settled');

-- ---- a wrong question is no error and no change ----
select is(pg_temp.act(20, k, p::jsonb, 200) ->> 'code', c, format('%s %s', k, p)) from (values ('CRAFT','{}','INVALID_REQUEST'), ('CRAFT','{"recipeId":"recipe.carp_grill"}','UNKNOWN_RECIPE'), ('CRAFT','{"recipeId":null}','UNKNOWN_RECIPE'),
 ('GRANT','{"itemId":"material.timber"}','INVALID_REQUEST'), ('CRAFT','{"recipeId":"recipe.plant_fiber_fabric","quantity":50}','INVALID_REQUEST'), ('CRAFT','[]','INVALID_REQUEST'), ('CONTRIBUTE','{"itemId":"material.woven_fabric","quantity":1e9}','INVALID_QUANTITY'),
 ('CONTRIBUTE','{"itemId":"material.woven_fabric","quantity":-1}','INVALID_QUANTITY'), ('CONTRIBUTE','{"itemId":"material.woven_fabric","quantity":1}','NOT_ENOUGH'), ('TAKE_BACK','{"placementId":"x"}','NOT_PLACED'), ('TAKE_BACK','{"placementId":null}','NOT_PLACED'),
 ('REPORT','{"questId":"Q1","acceptedAt":"soon"}','STALE_QUEST'), ('REPORT','{"questId":"Q1","acceptedAt":null}','STALE_QUEST'), ('GOAL','{"goal":"RICH"}','INVALID_REQUEST'), ('TRACK','{"id":"Q2"}','NOT_TRACKABLE'), ('LEARN','{"techniqueId":null}','UNKNOWN_TECHNIQUE'),
 ('PLACE','{"placement":null}','INVALID_LAYOUT'), ('PLACE','{"placement":{"id":"b1110000-0000-4000-8000-000000000001","itemId":"furniture.crafted_fabric_cushion","surface":"floor","x":1e300,"z":0,"yaw":0}}','INVALID_LAYOUT')) q(k, p, c);
select is(pg_temp.act(20, 'CRAFT', jsonb_build_object('recipeId', repeat('x', 2000)), 200) ->> 'code', 'INVALID_REQUEST', 'a huge question is not looked at');
select is((select count(*) from private.world_life_rpg_receipts where user_id = pg_temp.a()), 1::bigint, 'refusals leave no receipt');

-- ---- all of it or nothing ----
select pg_temp.give('material.plant_fiber', 1, 'fibre');
create function pg_temp.explode() returns trigger language plpgsql as $$ begin raise exception 'BOOM'; end $$;
create trigger boom before insert on private.world_life_rpg_receipts for each row execute function pg_temp.explode();
select throws_ok($$select pg_temp.act(30, 'CRAFT', '{"recipeId":"recipe.plant_fiber_fabric"}', 210)$$, 'P0001', 'BOOM', 'when the last step fails');
select is(array[pg_temp.has('material.plant_fiber'), pg_temp.has('material.woven_fabric')], array[2, 0], 'the material is back and there is no fabric');
select is((select count(*) from private.world_player_life_rpg_skills where user_id = pg_temp.a() and skill_id = 'life.crafting'), 0::bigint, 'and no XP');
drop trigger boom on private.world_life_rpg_receipts;
select is(pg_temp.act(30, 'CRAFT', '{"recipeId":"recipe.plant_fiber_fabric"}', 211) ->> 'replayed', 'false', 'the same key then does it for the first time');
select is(array[pg_temp.has('material.plant_fiber'), pg_temp.has('material.woven_fabric')], array[0, 1], 'two fibres became one fabric');

-- ---- the room: one rule in two places must not drift apart ----
select pg_temp.give(i, n, 'room-' || i) from (values ('furniture.crafted_fabric_cushion', 7), ('furniture.crafted_desk_frame', 2)) g(i, n);
insert into public.world_player_rooms(id, owner_user_id) values ('b1110000-0000-4000-8000-0000000000aa', pg_temp.a());
select pg_temp.give(i, 1, 'own-' || i) from unnest(array['furniture.induck_cushion','furniture.dorm_monitor']) i
 where not exists (select 1 from private.world_player_items o where o.user_id = pg_temp.a() and o.item_id = i);
create function pg_temp.saved_says(p jsonb) returns text language plpgsql as $$ begin
  perform private.validate_world_room_furniture_v1(pg_temp.a(), jsonb_build_array(p || jsonb_build_object('itemId', case p->>'itemId' when 'furniture.crafted_desk_frame' then 'furniture.dorm_monitor' else 'furniture.induck_cushion' end)));
  return null; exception when others then return sqlerrm; end $$;
create temp table room_grid as select p, private.world_life_rpg_placement_problem_v1(pg_temp.a(), p) as here, pg_temp.saved_says(p) as there from (
  select jsonb_build_object('id', 'b1110000-0000-4000-8000-000000000001', 'itemId', s.item, 'surface', s.surface, 'x', x * .25, 'z', z * .25, 'yaw', yaw) as p
  from (values ('furniture.crafted_fabric_cushion','floor',-30,30,-18,18), ('furniture.crafted_fabric_cushion','bed',-20,-10,1,14), ('furniture.crafted_desk_frame','desk',7,16,4,9), ('furniture.crafted_desk_frame','floor',0,1,0,1)) s(item, surface, x1, x2, z1, z2),
    generate_series(s.x1, s.x2) x, generate_series(s.z1, s.z2) z, unnest(array[0, 45, 90]) yaw) g;
select is((select count(*) from room_grid where here is distinct from there), 0::bigint, format('the room rules agree on all %s spots', (select count(*) from room_grid)));
select set_eq($$select distinct coalesce(here, 'FREE') from room_grid$$, array['FREE','ROOM_BOUNDS','EXIT_BLOCKED','FURNITURE_OVERLAP','INVALID_LAYOUT'], 'and every answer was met');
create function pg_temp.piece(n integer, x numeric, z numeric, item text default 'furniture.crafted_fabric_cushion', surface text default 'floor') returns jsonb language sql immutable as
 $$ select jsonb_build_object('placement', jsonb_build_object('id', 'b1110000-0000-4000-8000-' || lpad(n::text, 12, '0'), 'itemId', item, 'surface', surface, 'x', x, 'z', z, 'yaw', 0)) $$;
insert into private.world_room_layouts(room_id, revision, objects) values ('b1110000-0000-4000-8000-0000000000aa', 4, '[{"id":"b1110000-0000-4000-8000-0000000000bb","itemId":"furniture.induck_cushion","surface":"floor","x":-6,"z":0,"yaw":0}]');
select is(pg_temp.act(40, 'PLACE', pg_temp.piece(1, -6, 0), 300) ->> 'code', 'FURNITURE_OVERLAP', 'not on the furniture of the saved room');
select is(pg_temp.act(40, 'PLACE', pg_temp.piece(1, -5.5, 2.5), 300) ->> 'ok', 'true', 'beside it');
select is((select (revision, objects->0->>'itemId', jsonb_array_length(objects))::text from private.world_room_layouts where room_id = 'b1110000-0000-4000-8000-0000000000aa'), '(4,furniture.induck_cushion,1)', 'the saved room is untouched');
select is(pg_temp.act(40 + n, 'PLACE', pg_temp.piece(1 + n, -6 + n, -3), 301) ->> 'ok', 'true', 'cushion ' || n) from generate_series(1, 4) n;
select is(pg_temp.act(45, 'PLACE', pg_temp.piece(6, 2.5, 1.75, 'furniture.crafted_desk_frame', 'desk'), 302) ->> 'ok', 'true', 'a frame on the desk');
select is(pg_temp.act(46, 'PLACE', pg_temp.piece(7, -6, 3.5), 303) ->> 'code', 'PLACEMENT_LIMIT', 'six pieces at the most');
select is(pg_temp.act(47, 'TAKE_BACK', '{"placementId":"b1110000-0000-4000-8000-000000000001"}', 304) ->> 'ok', 'true', 'one comes back');
select is(pg_temp.act(48, 'TAKE_BACK', '{"placementId":"b1110000-0000-4000-8000-000000000001"}', 304) ->> 'code', 'NOT_PLACED', 'but not twice');
select is(pg_temp.has('furniture.crafted_fabric_cushion'), 3, 'seven cushions: four in the room, three in the bag');

-- ---- buying ----
select is(pg_temp.sell(50, 'material.woven_fabric', 1, 400) ->> 'code', 'BUYING_CLOSED', 'progress can be open without the buyer');
update private.world_life_rpg_runtime set buying_enabled = true;
select pg_temp.give('material.timber', 20, 'timber');
create temp table before as select pg_temp.coins() as coins;
create temp table first_sale as select pg_temp.sell(51, 'material.timber', 3, 400) as answer;
select is((select answer #>> '{receipt,coins}' from first_sale), '12', 'three timbers at four coins');
select is(array[pg_temp.has('material.timber')::bigint, pg_temp.coins() - (select coins from before)], array[17::bigint, 12], 'goods out, coins in');
select is(pg_temp.sell(51, 'material.timber', 3, 401) - 'replayed', (select answer - 'replayed' from first_sale), 'the same sale again: the same receipt');
select is(pg_temp.coins() - (select coins from before), 12::bigint, 'paid once');
select is(pg_temp.sell(51, 'material.timber', 4, 401) ->> 'code', 'KEY_REUSED', 'the same key for another sale');
select is(pg_temp.sell(52, 'material.timber', 5, 402), '{"ok":false,"code":"CAP_REACHED","left":18,"most":4,"weekly":false}', 'over the 30 of a day: the whole sale is refused, with what would fit');
select is(pg_temp.sell(53, i, q, 403, v) ->> 'code', c, format('%s × %s, version %s', i, q, v)) from (values ('material.timber',1,2,'PRICE_CHANGED'), ('material.timber',0,1,'INVALID_QUANTITY'), ('material.timber',-3,1,'INVALID_QUANTITY'), ('material.timber',null,1,'INVALID_QUANTITY'),
 ('material.timber',18,1,'NOT_ENOUGH'), ('material.fish_carp',1,1,'NOT_BOUGHT'), ('head.induck_cap',1,1,'NOT_BOUGHT'), (null,1,1,'INVALID_REQUEST'), ('material.timber',1,null,'INVALID_REQUEST')) q(i, q, v, c);
select is(pg_temp.sell(54, 'material.timber', 4, 404) #>> '{receipt,coins}', '16', 'what fits is bought');
select is(pg_temp.sell(55, 'material.timber', 1, 405) ->> 'code', 'CAP_REACHED', 'two coins of room are not enough for one timber');
select is(pg_temp.sell(56, 'material.timber', 7, 86400) #>> '{receipt,coins}', '28', 'tomorrow is another day');
select is(pg_temp.sell(57, 'material.timber', 6, 2 * 86400) #>> '{receipt,coins}', '24', 'and the day after');
select is(pg_temp.sell(58, 'material.woven_fabric', 1, 3 * 86400) #>> '{receipt,coins}', '7', 'made things too');
select is(pg_temp.sell(59, 'furniture.crafted_fabric_cushion', 1, 4 * 86400), '{"ok":false,"code":"CAP_REACHED","left":3,"most":0,"weekly":true}', 'ninety coins a week');
select is(pg_temp.sell(60, 'furniture.crafted_fabric_cushion', 3, 7 * 86400) #>> '{receipt,coins}', '30', 'the next Monday opens a new week');
select is((select sum(coins) from private.world_life_rpg_sales where user_id = pg_temp.a()), (pg_temp.coins() - (select coins from before))::numeric, 'every coin has a sale behind it');
select is((select count(*) from private.world_life_rpg_sales s join private.world_currency_transactions w on w.transaction_id = s.wallet_transaction_id where s.user_id = pg_temp.a() and w.amount = s.coins and w.balance_after - w.balance_before = s.coins and w.source_type = 'life_shop_sale'), 6::bigint, 'and a wallet entry');
create trigger boom before insert on private.world_life_rpg_sales for each row execute function pg_temp.explode();
select pg_temp.give('material.iron_hardware', 2, 'hardware');
create temp table then_coins as select pg_temp.coins() as coins;
select throws_ok($$select pg_temp.sell(61, 'material.iron_hardware', 1, 15 * 86400)$$, 'P0001', 'BOOM', 'when the sale cannot be written');
select is(array[pg_temp.has('material.iron_hardware')::bigint, pg_temp.coins()], array[2, (select coins from then_coins)], 'the goods are back and no coin was made');
drop trigger boom on private.world_life_rpg_sales;
insert into private.world_shops(shop_id, display_name, status) select 'shop.life_test', '시험', 'ACTIVE';
insert into private.world_shop_listings(listing_id, shop_id, position, item_id, quantity, currency_id, price, status) values ('offer.life_test.hardware', 'shop.life_test', 1, 'material.iron_hardware', 1, 'currency.induck_coin', 4, 'ACTIVE');
select is(pg_temp.sell(61, 'material.iron_hardware', 1, 15 * 86400) ->> 'code', 'NOT_BOUGHT', 'what a shop sells for less is not bought back');

-- ---- prices: making must never be a machine for coins ----
select is((select count(*) from private.world_life_rpg_recipes r join private.world_life_rpg_buy_prices made on made.item_id = r.output_item_id
  left join private.world_life_rpg_techniques t on t.recipe_id = r.recipe_id and t.effect = 'RETURN' left join private.world_life_rpg_buy_prices back on back.item_id = t.item_id
  cross join lateral (select sum((c->>'quantity')::integer * p.unit_price) as cost, count(*) filter (where p.item_id is null) as unpriced from jsonb_array_elements(r.consumes) c left join private.world_life_rpg_buy_prices p on p.item_id = c->>'itemId') raw
  where raw.unpriced > 0 or made.unit_price * r.output_quantity > raw.cost - coalesce(t.quantity * back.unit_price::numeric / t.every, 0)), 0::bigint, 'no product is worth more than what really went into it');

-- ---- history ----
select throws_ok($$update private.world_life_rpg_receipts set receipt = '{}'$$, '42501', 'LIFE_RPG_HISTORY_APPEND_ONLY', 'receipts stay as they are');
select throws_ok($$delete from private.world_life_rpg_sales$$, '42501', 'LIFE_RPG_HISTORY_APPEND_ONLY', 'sales too');
select lives_ok($$delete from auth.users where id = pg_temp.a()$$, 'an account can be deleted');
select is((select count(*) from private.world_life_rpg_receipts) + (select count(*) from private.world_life_rpg_sales) + (select count(*) from private.world_player_life_rpg where user_id = pg_temp.a())
  + (select count(*) from private.world_player_life_rpg_placements), 0::bigint, 'and takes its history with it');
select * from finish();
rollback;
