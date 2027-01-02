-- Life RPG on the account, stage C ("C server" and "C buying" of the plan). Closed by default.
--
-- The practice yard already ran as a rehearsal in one browser (apps/world/src/life-loop/life-loop-store.js).
-- This migration keeps the same rules for a signed-in account: gathering, making, contributing, placing and
-- taking back, life XP, techniques, errands and the request of the day, and an NPC that buys what was made.
-- Every change is one transaction under a request key: material out, result in, XP, receipt. The same key
-- again returns the same receipt and changes nothing; a refused request writes nothing.
--
-- Owners: items stay with the Inventory primitives, coins with the Wallet primitive. Life RPG owns only the
-- tables made here. Nothing here touches fishing, the quests, the saved room, the account's life skills
-- (world_player_life_skills) or any row that existed before.
-- Rehearsal records of a browser are not imported: there is no function that would take them.
--
-- Opening it is an operator's decision in a later forward migration:
--   update private.world_life_rpg_runtime set progress_enabled = true;   -- progress of accounts
--   update private.world_life_rpg_runtime set buying_enabled = true;     -- coins for goods
-- This repository's migrations target disposable local databases only, never Production.

-- ---- items ---------------------------------------------------------------------------------------------------
-- COMING_SOON: not in the collection, in no shop, and only the functions below hand them out; an owner sees them
-- in the bag of the account as not ready yet. The campus leaf is the game's own item already. 105 = a full stack of 99 and the six pieces that may come back out of the room.
insert into private.world_item_catalog(item_id, category, ownership_policy, max_stack, status) values
  ('material.plant_fiber',             'MATERIAL',  'STACKABLE',  99, 'COMING_SOON'),
  ('material.woven_fabric',            'MATERIAL',  'STACKABLE',  99, 'COMING_SOON'),
  ('material.leaf_dye',                'MATERIAL',  'STACKABLE',  99, 'COMING_SOON'),
  ('material.timber',                  'MATERIAL',  'STACKABLE',  99, 'COMING_SOON'),
  ('material.iron_hardware',           'MATERIAL',  'STACKABLE',  99, 'COMING_SOON'),
  ('furniture.crafted_fabric_cushion', 'FURNITURE', 'STACKABLE', 105, 'COMING_SOON'),
  ('furniture.crafted_desk_frame',     'FURNITURE', 'STACKABLE', 105, 'COMING_SOON');

-- ---- definitions (written by migrations only) -----------------------------------------------------------------
create table private.world_life_rpg_runtime (
  singleton boolean primary key default true check (singleton),
  progress_enabled boolean not null default false,
  buying_enabled boolean not null default false,
  constraint world_life_rpg_runtime_order check (progress_enabled or not buying_enabled)
);
insert into private.world_life_rpg_runtime default values;

create table private.world_life_rpg_nodes (
  node_id text primary key check (node_id ~ '^gathering\.[a-z0-9_]+(\.[a-z0-9_]+)+$' and char_length(node_id) <= 80),
  node_version integer not null check (node_version > 0),
  kind text not null check (kind in ('FIBER_TUFT','LEAF_PILE','PRACTICE_LOG','IRON_ORE')),
  item_id text not null references private.world_item_catalog(item_id),
  quantity integer not null check (quantity between 1 and 9),
  skill_id text not null,
  xp integer not null check (xp >= 0),
  first_xp integer not null check (first_xp >= 0),
  hold_ms integer not null check (hold_ms between 1000 and 3000),
  regrow_ms integer not null check (regrow_ms between 45000 and 90000),
  enabled boolean not null
);
insert into private.world_life_rpg_nodes
select 'gathering.practice_yard.' || n.name, 1, k.kind, k.item_id, 1, k.skill_id, k.xp, k.first_xp, k.hold_ms, k.regrow_ms, true
from (values
  ('FIBER_TUFT',   'material.plant_fiber',   'life.gathering',   25,  0, 1800, 60000),
  ('LEAF_PILE',    'material.campus_leaf',   'life.gathering',   15,  0, 1300, 45000),
  ('PRACTICE_LOG', 'material.timber',        'life.woodcutting', 20, 80, 1800, 60000),
  ('IRON_ORE',     'material.iron_hardware', 'life.mining',      20, 80, 1800, 60000)
) as k(kind, item_id, skill_id, xp, first_xp, hold_ms, regrow_ms)
join (values
  ('FIBER_TUFT', 'fiber_tuft_01'), ('FIBER_TUFT', 'fiber_tuft_02'), ('FIBER_TUFT', 'fiber_tuft_03'),
  ('FIBER_TUFT', 'fiber_tuft_04'), ('FIBER_TUFT', 'fiber_tuft_05'),
  ('LEAF_PILE', 'leaf_pile_01'), ('LEAF_PILE', 'leaf_pile_02'), ('LEAF_PILE', 'leaf_pile_03'), ('LEAF_PILE', 'leaf_pile_04'),
  ('PRACTICE_LOG', 'practice_log_01'), ('IRON_ORE', 'iron_ore_01')
) as n(kind, name) on n.kind = k.kind;

-- A table of its own beside world_recipe_catalog, whose rows all ask for an owned and placed station.
create table private.world_life_rpg_recipes (
  recipe_id text primary key check (recipe_id ~ '^recipe\.[a-z0-9_]+$' and char_length(recipe_id) <= 80),
  revision integer not null check (revision > 0),
  mutation_type text not null check (mutation_type in ('CRAFT','PROCESS')),
  consumes jsonb not null check (jsonb_typeof(consumes) = 'array' and jsonb_array_length(consumes) > 0),
  output_item_id text not null references private.world_item_catalog(item_id),
  output_quantity integer not null check (output_quantity between 1 and 9),
  xp integer not null check (xp >= 0),
  enabled boolean not null
);
insert into private.world_life_rpg_recipes values
  ('recipe.plant_fiber_fabric', 1, 'PROCESS', '[{"itemId":"material.plant_fiber","quantity":2}]', 'material.woven_fabric', 1, 20, true),
  ('recipe.campus_leaf_dye',    1, 'PROCESS', '[{"itemId":"material.campus_leaf","quantity":3}]', 'material.leaf_dye', 1, 20, true),
  ('recipe.fabric_cushion',     1, 'CRAFT',   '[{"itemId":"material.woven_fabric","quantity":2}]', 'furniture.crafted_fabric_cushion', 1, 60, true),
  ('recipe.desk_frame',         1, 'CRAFT',   '[{"itemId":"material.iron_hardware","quantity":1},{"itemId":"material.timber","quantity":1}]', 'furniture.crafted_desk_frame', 1, 80, true);

create table private.world_life_rpg_techniques (
  technique_id text primary key check (technique_id ~ '^trial\.[a-z_]+\.[a-z_]+$'),
  position smallint not null unique,
  skill_id text not null,
  required_level integer not null check (required_level > 0),
  required_technique_id text references private.world_life_rpg_techniques(technique_id),
  cost integer not null check (cost > 0),
  effect text not null check (effect in ('HOLD','REGROW','EXTRA','RETURN')),
  effect_ms integer,
  every integer,
  quantity integer,
  recipe_id text references private.world_life_rpg_recipes(recipe_id),
  item_id text references private.world_item_catalog(item_id),
  constraint world_life_rpg_techniques_effect check (
    effect in ('HOLD','REGROW') and effect_ms > 0 and every is null and quantity is null and recipe_id is null and item_id is null
    or effect = 'EXTRA' and effect_ms is null and every > 1 and quantity > 0 and recipe_id is null and item_id is null
    or effect = 'RETURN' and effect_ms is null and every > 1 and quantity > 0 and recipe_id is not null and item_id is not null)
);
insert into private.world_life_rpg_techniques values
  ('trial.gathering.pick',        1, 'life.gathering',   2, null,                          1, 'HOLD',   200,   null, null, null, null),
  ('trial.gathering.sprout',      2, 'life.gathering',   3, 'trial.gathering.pick',        1, 'REGROW', 10000, null, null, null, null),
  ('trial.gathering.bundle',      3, 'life.gathering',   3, 'trial.gathering.pick',        1, 'EXTRA',  null,  3,    1,    null, null),
  ('trial.woodcutting.clean_cut', 4, 'life.woodcutting', 2, null,                          1, 'HOLD',   200,   null, null, null, null),
  ('trial.woodcutting.stump',     5, 'life.woodcutting', 3, 'trial.woodcutting.clean_cut', 1, 'REGROW', 10000, null, null, null, null),
  ('trial.woodcutting.split',     6, 'life.woodcutting', 3, 'trial.woodcutting.clean_cut', 1, 'EXTRA',  null,  3,    1,    null, null),
  ('trial.mining.strike',         7, 'life.mining',      2, null,                          1, 'HOLD',   200,   null, null, null, null),
  ('trial.mining.vein',           8, 'life.mining',      3, 'trial.mining.strike',         1, 'REGROW', 10000, null, null, null, null),
  ('trial.mining.sort',           9, 'life.mining',      3, 'trial.mining.strike',         1, 'EXTRA',  null,  3,    1,    null, null),
  ('trial.crafting.weave',       10, 'life.crafting',    2, null,                          1, 'RETURN', null,  4,    1,    'recipe.plant_fiber_fabric', 'material.plant_fiber'),
  ('trial.crafting.sew',         11, 'life.crafting',    3, 'trial.crafting.weave',        1, 'RETURN', null,  2,    1,    'recipe.fabric_cushion',     'material.woven_fabric'),
  ('trial.crafting.plane',       12, 'life.crafting',    3, 'trial.crafting.weave',        1, 'RETURN', null,  2,    1,    'recipe.desk_frame',         'material.timber');

-- The community build stays a rehearsal: one's own copy of it, starting in the last stage.
create table private.world_life_rpg_project_stages (
  project_id text not null check (project_id ~ '^project\.[a-z0-9_]+$'),
  stage smallint not null check (stage > 0),
  item_id text not null references private.world_item_catalog(item_id),
  quantity integer not null check (quantity > 0),
  xp_each integer not null check (xp_each >= 0),
  primary key (project_id, stage, item_id)
);
insert into private.world_life_rpg_project_stages values
  ('project.happy_dorm_rehearsal', 1, 'material.timber',        24, 0),
  ('project.happy_dorm_rehearsal', 1, 'material.iron_hardware', 12, 0),
  ('project.happy_dorm_rehearsal', 2, 'material.timber',        36, 0),
  ('project.happy_dorm_rehearsal', 2, 'material.iron_hardware', 18, 0),
  ('project.happy_dorm_rehearsal', 3, 'material.timber',        24, 0),
  ('project.happy_dorm_rehearsal', 3, 'material.woven_fabric',  12, 5);

-- Who buys, and for at most how many coins a day and a week (Korean days, weeks from Monday). The caps count
-- everything the account sold to any NPC buyer.
create table private.world_life_rpg_buyers (
  shop_id text primary key check (shop_id ~ '^shop\.[a-z][a-z0-9_]*$' and char_length(shop_id) <= 60),
  display_name text not null check (char_length(display_name) between 1 and 40),
  daily_cap bigint not null check (daily_cap > 0),
  weekly_cap bigint not null check (weekly_cap >= daily_cap),
  status text not null check (status in ('ACTIVE','DISABLED'))
);
insert into private.world_life_rpg_buyers values ('shop.life_workshop_buyer', '생활 공방 매입대', 30, 90, 'ACTIVE');

-- PLAN: the draft price of the plan v1.0. CANDIDATE: the plan names none; chosen so that making something is
-- never worth more coins than what went into it, also with every technique that gives material back learned.
-- A changed price gets a new version, so a question asked at the old price is refused, not paid.
create table private.world_life_rpg_buy_prices (
  shop_id text not null references private.world_life_rpg_buyers(shop_id),
  item_id text not null references private.world_item_catalog(item_id),
  position smallint not null,
  unit_price bigint not null check (unit_price > 0),
  price_version integer not null check (price_version > 0),
  origin text not null check (origin in ('PLAN','CANDIDATE')),
  status text not null check (status in ('ACTIVE','DISABLED')),
  primary key (shop_id, item_id),
  unique (shop_id, position)
);
insert into private.world_life_rpg_buy_prices values -- made goods first, as the stall shows them
  ('shop.life_workshop_buyer', 'furniture.crafted_desk_frame',     1,  7, 1, 'CANDIDATE', 'ACTIVE'), -- 4 + 5 = 9, with the timber back every 2nd time 7
  ('shop.life_workshop_buyer', 'furniture.crafted_fabric_cushion', 2, 10, 1, 'CANDIDATE', 'ACTIVE'), -- 2 fabric = 14, with one back every 2nd time 10.5
  ('shop.life_workshop_buyer', 'material.woven_fabric',            3,  7, 1, 'CANDIDATE', 'ACTIVE'), -- 2 fibre = 8, with a fibre back every 4th time 7
  ('shop.life_workshop_buyer', 'material.leaf_dye',                4,  6, 1, 'CANDIDATE', 'ACTIVE'), -- 3 leaves = 6
  ('shop.life_workshop_buyer', 'material.timber',                  5,  4, 1, 'PLAN',      'ACTIVE'), -- a log of the plan gives one timber
  ('shop.life_workshop_buyer', 'material.iron_hardware',           6,  5, 1, 'PLAN',      'ACTIVE'), -- an ore of the plan gives one hardware
  ('shop.life_workshop_buyer', 'material.plant_fiber',             7,  4, 1, 'PLAN',      'ACTIVE'),
  ('shop.life_workshop_buyer', 'material.campus_leaf',             8,  2, 1, 'PLAN',      'ACTIVE');

-- ---- state of an account -------------------------------------------------------------------------------------
create table private.world_player_life_rpg (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  goal text not null default 'BUILD' check (goal in ('BUILD','CUSHION','FRAME','SELL')),
  awaiting_goal boolean not null default false,
  tracking text check (tracking in ('Q1','Q2','DAILY')),
  started_at timestamptz not null,
  first_harvest_at timestamptz, first_cushion_at timestamptz, first_placed_at timestamptz,
  first_frame_at timestamptz, first_exhibited_at timestamptz,
  project_id text not null default 'project.happy_dorm_rehearsal',
  project_stage smallint not null default 3,
  project_received jsonb not null default '{"material.timber":24,"material.woven_fabric":8}' check (jsonb_typeof(project_received) = 'object'),
  project_contributed integer not null default 0 check (project_contributed >= 0),
  project_finished_at timestamptz,
  q1_accepted_at timestamptz, q1_reported_at timestamptz,
  q2_accepted_at timestamptz, q2_made_at timestamptz, q2_reported_at timestamptz,
  daily_day date, daily_quest_id text check (daily_quest_id in ('D1','D2','D3')), daily_accepted_at timestamptz,
  daily_done jsonb not null default '{}' check (jsonb_typeof(daily_done) = 'object'), daily_reported_at timestamptz,
  expired_day date, expired_quest_id text check (expired_quest_id in ('D1','D2','D3')),
  -- One open harvest per account. Beginning another one, also on another device, takes its place.
  attempt_id uuid, attempt_node_id text, attempt_started_at timestamptz, attempt_hold_ms integer, attempt_regrow_ms integer,
  updated_at timestamptz not null,
  constraint world_player_life_rpg_q1 check (q1_reported_at is null or q1_accepted_at is not null),
  constraint world_player_life_rpg_q2 check ((q2_accepted_at is null or q1_reported_at is not null) and (q2_reported_at is null or q2_made_at is not null)),
  constraint world_player_life_rpg_daily check ((daily_quest_id is null) = (daily_accepted_at is null) and (daily_reported_at is null or daily_quest_id is not null)
    and (daily_quest_id is null or daily_day is not null and q2_reported_at is not null)),
  constraint world_player_life_rpg_attempt check (num_nulls(attempt_id, attempt_node_id, attempt_started_at, attempt_hold_ms, attempt_regrow_ms) in (0, 5))
);
create table private.world_player_life_rpg_skills (
  user_id uuid not null references private.world_player_life_rpg(user_id) on delete cascade,
  skill_id text not null check (skill_id in ('life.gathering','life.woodcutting','life.mining','life.crafting')),
  xp bigint not null check (xp between 0 and 1000000000),
  first_bonus boolean not null default false,
  primary key (user_id, skill_id)
);
create table private.world_player_life_rpg_techniques (
  user_id uuid not null references private.world_player_life_rpg(user_id) on delete cascade,
  technique_id text not null references private.world_life_rpg_techniques(technique_id),
  progress integer not null default 0 check (progress >= 0),
  learned_at timestamptz not null,
  primary key (user_id, technique_id)
);
create table private.world_player_life_rpg_nodes (
  user_id uuid not null references private.world_player_life_rpg(user_id) on delete cascade,
  node_id text not null references private.world_life_rpg_nodes(node_id),
  ready_at timestamptz not null,
  regrow_ms integer not null check (regrow_ms > 0),
  primary key (user_id, node_id)
);
-- Crafted furniture lies beside the saved room layout, never in it: the layout, its editor and its revision stay as they are.
create table private.world_player_life_rpg_placements (
  user_id uuid not null references private.world_player_life_rpg(user_id) on delete cascade,
  placement_id uuid not null,
  item_id text not null check (item_id in ('furniture.crafted_fabric_cushion','furniture.crafted_desk_frame')),
  surface text not null check (surface in ('floor','desk','bed')),
  x numeric(6,2) not null, z numeric(6,2) not null,
  yaw smallint not null check (yaw between 0 and 315 and yaw % 45 = 0),
  postcard_id text check (postcard_id in ('poi.inkyung-pond','poi.main-hall','poi.building-5','poi.main-gate')),
  position bigint generated always as identity,
  primary key (user_id, placement_id),
  constraint world_player_life_rpg_placements_frame check (postcard_id is null or item_id = 'furniture.crafted_desk_frame')
);
create table private.world_life_rpg_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  request jsonb not null check (jsonb_typeof(request) = 'object'),
  receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
  created_at timestamptz not null,
  primary key (user_id, request_id)
);
create table private.world_life_rpg_sales (
  user_id uuid not null,
  request_id uuid not null,
  shop_id text not null, item_id text not null,
  quantity integer not null check (quantity > 0),
  unit_price bigint not null check (unit_price > 0),
  price_version integer not null,
  coins bigint not null,
  sold_on date not null, week_from date not null,
  wallet_transaction_id uuid not null unique,
  created_at timestamptz not null,
  primary key (user_id, request_id),
  foreign key (user_id, request_id) references private.world_life_rpg_receipts(user_id, request_id) on delete cascade,
  constraint world_life_rpg_sales_math check (coins = unit_price * quantity),
  constraint world_life_rpg_sales_week check (week_from = date_trunc('week', sold_on)::date)
);
create index world_life_rpg_sales_week_idx on private.world_life_rpg_sales (user_id, week_from, sold_on);

do $$
declare v_table text;
begin
  foreach v_table in array array['world_life_rpg_runtime','world_life_rpg_nodes','world_life_rpg_recipes','world_life_rpg_techniques',
    'world_life_rpg_project_stages','world_life_rpg_buyers','world_life_rpg_buy_prices','world_player_life_rpg','world_player_life_rpg_skills',
    'world_player_life_rpg_techniques','world_player_life_rpg_nodes','world_player_life_rpg_placements','world_life_rpg_receipts','world_life_rpg_sales'] loop
    execute format('alter table private.%I enable row level security', v_table);
    execute format('revoke all on private.%I from public, anon, authenticated, service_role', v_table);
  end loop;
end;
$$;

-- Receipts and sales are history: nobody changes them, and they go only with the account itself.
create function private.world_life_rpg_history_append_only_v1()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from auth.users u where u.id = old.user_id) then return old; end if;
  raise exception 'LIFE_RPG_HISTORY_APPEND_ONLY' using errcode = '42501';
end;
$$;
create trigger world_life_rpg_receipts_append_only before update or delete on private.world_life_rpg_receipts
for each row execute function private.world_life_rpg_history_append_only_v1();
create trigger world_life_rpg_sales_append_only before update or delete on private.world_life_rpg_sales
for each row execute function private.world_life_rpg_history_append_only_v1();

-- ---- helpers ------------------------------------------------------------------------------------------------
/* The client counts in milliseconds since 1970. */
create function private.world_life_rpg_ms_v1(p_at timestamptz) returns bigint
language sql immutable set search_path = '' as $$ select round(extract(epoch from p_at) * 1000)::bigint $$;

create function private.world_life_rpg_day_v1(p_at timestamptz) returns date
language sql immutable set search_path = '' as $$ select (p_at at time zone 'Asia/Seoul')::date $$;

/* Level and points of a skill, both from the game's own immutable curve. */
create function private.world_life_rpg_level_v1(p_xp bigint, out level integer, out points integer)
language sql stable security definer set search_path = '' as $$
  select t.level, t.cumulative_sp from private.world_life_skill_thresholds t
  where t.curve_id = 'life.common.v1' and t.min_total_xp <= p_xp order by t.level desc limit 1
$$;

create function private.world_life_rpg_held_v1(p_user uuid, p_item text) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select i.quantity from private.world_player_items i where i.user_id = p_user and i.item_id = p_item), 0)
$$;

/* The row of the account, and the page of the calendar. A request that midnight closed is put away unpaid. */
create function private.world_life_rpg_open_v1(p_user uuid, p_at timestamptz) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_today date := private.world_life_rpg_day_v1(p_at);
begin
  insert into private.world_player_life_rpg(user_id, started_at, updated_at) values (p_user, p_at, p_at) on conflict (user_id) do nothing;
  update private.world_player_life_rpg as me set
    expired_day = case when me.daily_quest_id is not null and me.daily_reported_at is null then me.daily_day end,
    expired_quest_id = case when me.daily_reported_at is null then me.daily_quest_id end,
    daily_day = v_today, daily_quest_id = null, daily_accepted_at = null, daily_done = '{}', daily_reported_at = null,
    tracking = nullif(me.tracking, 'DAILY'), revision = me.revision + 1, updated_at = p_at
  where me.user_id = p_user and me.q2_reported_at is not null and (me.daily_day is null or me.daily_day < v_today);
end;
$$;

/* Adds XP and tells what that changed: { skillId, amount, from, to, points }. */
create function private.world_life_rpg_gain_v1(p_user uuid, p_skill text, p_amount integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_before bigint; v_after bigint; v_from record; v_to record;
begin
  select s.xp into v_before from private.world_player_life_rpg_skills s where s.user_id = p_user and s.skill_id = p_skill;
  v_before := coalesce(v_before, 0); v_after := least(v_before + p_amount, 1000000000);
  insert into private.world_player_life_rpg_skills as mine(user_id, skill_id, xp) values (p_user, p_skill, v_after)
    on conflict (user_id, skill_id) do update set xp = excluded.xp;
  select * into v_from from private.world_life_rpg_level_v1(v_before);
  select * into v_to from private.world_life_rpg_level_v1(v_after);
  return jsonb_build_object('skillId', p_skill, 'amount', v_after - v_before, 'from', v_from.level, 'to', v_to.level, 'points', v_to.points - v_from.points);
end;
$$;

/* A success that today's request asked for. */
create function private.world_life_rpg_count_today_v1(p_user uuid, p_part text, p_at timestamptz) returns void
language sql volatile security definer set search_path = '' as $$
  update private.world_player_life_rpg as me
     set daily_done = me.daily_done || jsonb_build_object(p_part, least(part.total, coalesce((me.daily_done ->> p_part)::integer, 0) + 1))
    from (values ('D1','fiber',4), ('D2','log',1), ('D2','ore',1), ('D3','weave',2)) as part(quest_id, key, total)
   where me.user_id = p_user and me.daily_quest_id = part.quest_id and part.key = p_part
     and me.daily_reported_at is null and me.daily_day = private.world_life_rpg_day_v1(p_at)
$$;

/*
 * Null when a crafted piece may lie there, otherwise why not. The same floor, desk and bed as
 * validate_world_room_furniture_v1, which cannot be asked itself: it wants the pieces in the saved layout and the
 * footprint items owned. Test 111 compares the two over the whole room.
 */
create function private.world_life_rpg_placement_problem_v1(p_user uuid, p_piece jsonb) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  c_eps constant float8 := .0000001;
  v_item text; v_surface text; v_w float8; v_d float8; v_x float8; v_z float8; v_yaw float8; v_hw float8; v_hd float8;
  v_x1 float8; v_x2 float8; v_z1 float8; v_z2 float8;
begin
  if p_piece is null or jsonb_typeof(p_piece) <> 'object' then return 'INVALID_LAYOUT'; end if;
  if (select count(*) from jsonb_object_keys(p_piece)) <> 6 or not p_piece ?& array['id','itemId','surface','x','z','yaw']
    or jsonb_typeof(p_piece->'id') <> 'string' or jsonb_typeof(p_piece->'itemId') <> 'string' or jsonb_typeof(p_piece->'surface') <> 'string'
    or jsonb_typeof(p_piece->'x') <> 'number' or jsonb_typeof(p_piece->'z') <> 'number' or jsonb_typeof(p_piece->'yaw') <> 'number'
    or p_piece->>'id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return 'INVALID_LAYOUT'; end if;
  v_item := p_piece->>'itemId'; v_surface := p_piece->>'surface';
  if v_item = 'furniture.crafted_fabric_cushion' and v_surface in ('floor','bed') then v_w := .45; v_d := .4;
  elsif v_item = 'furniture.crafted_desk_frame' and v_surface = 'desk' then v_w := .52; v_d := .18;
  else return 'INVALID_LAYOUT'; end if;
  -- Enormous JSON numbers are turned away before they are cast.
  if abs((p_piece->>'x')::numeric) > 16 or abs((p_piece->>'z')::numeric) > 16 or mod((p_piece->>'x')::numeric, .25) <> 0 or mod((p_piece->>'z')::numeric, .25) <> 0
    or (p_piece->>'yaw')::numeric < 0 or (p_piece->>'yaw')::numeric >= 360 or mod((p_piece->>'yaw')::numeric, 45) <> 0 then return 'INVALID_LAYOUT'; end if;
  v_x := (p_piece->>'x')::float8; v_z := (p_piece->>'z')::float8; v_yaw := radians((p_piece->>'yaw')::float8);
  v_hw := (abs(cos(v_yaw)) * v_w + abs(sin(v_yaw)) * v_d) / 2; v_hd := (abs(sin(v_yaw)) * v_w + abs(cos(v_yaw)) * v_d) / 2;
  v_x1 := v_x - v_hw + c_eps; v_x2 := v_x + v_hw - c_eps; v_z1 := v_z - v_hd + c_eps; v_z2 := v_z + v_hd - c_eps;
  if not (case v_surface
    when 'floor' then v_x1 >= -7.04 and v_x2 <= 7.04 and v_z1 >= -4.1 and v_z2 <= 4.1
    when 'desk' then v_x1 >= 2.05 and v_x2 <= 3.85 and v_z1 >= 1.375 and v_z2 <= 2.025
    else v_x1 >= -4.55 and v_x2 <= -3.05 and v_z1 >= .6 and v_z2 <= 3.2 end) then return 'ROOM_BOUNDS'; end if;
  if v_surface = 'floor' and v_x1 < .9 and v_x2 > -.9 and v_z1 < -2.25 and v_z2 > -4.2 then return 'EXIT_BLOCKED'; end if;
  if exists (select 1 from (values
      ('floor', -4.6::float8, -3.0::float8, .55::float8, 3.25::float8), ('floor', 2.0, 3.9, 1.325, 2.075), ('floor', 2.675, 3.225, .575, 1.125),
      ('floor', 4.35, 4.95, 1.4, 2.9), ('floor', 4.275, 4.725, -3.125, -2.675),  -- bed, desk, chair, bookshelf, plant
      ('desk', 3.09, 3.51, 1.56, 1.84), ('bed', -4.296, -3.304, 2.63, 3.11)     -- what stands on the desk, the pillow
    ) as fixed(surface, x1, x2, z1, z2) where fixed.surface = v_surface and v_x1 < fixed.x2 and v_x2 > fixed.x1 and v_z1 < fixed.z2 and v_z2 > fixed.z1)
  then return 'FURNITURE_OVERLAP'; end if;
  -- The other crafted pieces and the furniture of the saved room. A rug lies under things, not in their way.
  if exists (
    with other as (
      select o.surface, o.x::float8 as x, o.z::float8 as z, radians(o.yaw::float8) as yaw,
        case when o.item_id = 'furniture.crafted_desk_frame' then .52 else .45 end::float8 as w, case when o.item_id = 'furniture.crafted_desk_frame' then .18 else .4 end::float8 as d
      from private.world_player_life_rpg_placements o where o.user_id = p_user and o.placement_id <> (p_piece->>'id')::uuid
      union all
      select o->>'surface', (o->>'x')::float8, (o->>'z')::float8, radians((o->>'yaw')::float8), def.width, def.depth
      from public.world_player_rooms r join private.world_room_layouts l on l.room_id = r.id cross join lateral jsonb_array_elements(l.objects) o
      join private.world_room_furniture_v1() def on def.item_id = o->>'itemId'
      where r.owner_user_id = p_user and r.room_type = 'DORM_1_BASIC' and not (def.flat and o->>'surface' = 'floor')
    ), half as (
      select surface, x, z, (abs(cos(yaw)) * w + abs(sin(yaw)) * d) / 2 as hw, (abs(sin(yaw)) * w + abs(cos(yaw)) * d) / 2 as hd from other
    )
    select 1 from half where surface = v_surface and v_x1 < x + hw and v_x2 > x - hw and v_z1 < z + hd and v_z2 > z - hd
  ) then return 'FURNITURE_OVERLAP'; end if;
  return null;
end;
$$;

/* Everything a screen needs, in the shape the rehearsal already has. STABLE: one snapshot, never half of a change. */
create function private.world_life_rpg_state_v1(p_user uuid, p_at timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', 1, 'revision', me.revision, 'goal', me.goal, 'awaitingGoal', me.awaiting_goal,
    'bag', coalesce((select jsonb_object_agg(i.item_id, i.quantity) from private.world_player_items i where i.user_id = me.user_id and i.quantity > 0
      and (i.item_id in (select n.item_id from private.world_life_rpg_nodes n) or i.item_id in (select r.output_item_id from private.world_life_rpg_recipes r))), '{}'),
    'readyAt', coalesce((select jsonb_object_agg(n.node_id, private.world_life_rpg_ms_v1(n.ready_at)) from private.world_player_life_rpg_nodes n where n.user_id = me.user_id and n.ready_at > p_at), '{}'),
    'placements', coalesce((select jsonb_agg(jsonb_build_object('id', p.placement_id, 'itemId', p.item_id, 'surface', p.surface, 'x', p.x::float8, 'z', p.z::float8, 'yaw', p.yaw) order by p.position)
      from private.world_player_life_rpg_placements p where p.user_id = me.user_id), '[]'),
    'postcardByPlacementId', coalesce((select jsonb_object_agg(p.placement_id, p.postcard_id) from private.world_player_life_rpg_placements p where p.user_id = me.user_id and p.postcard_id is not null), '{}'),
    'project', jsonb_build_object('projectId', me.project_id, 'stage', me.project_stage, 'received', me.project_received, 'contributed', me.project_contributed,
      'finishedAt', private.world_life_rpg_ms_v1(me.project_finished_at)),
    'milestones', jsonb_build_object('startedAt', private.world_life_rpg_ms_v1(me.started_at), 'firstHarvestAt', private.world_life_rpg_ms_v1(me.first_harvest_at),
      'firstCushionAt', private.world_life_rpg_ms_v1(me.first_cushion_at), 'firstPlacedAt', private.world_life_rpg_ms_v1(me.first_placed_at),
      'firstFrameAt', private.world_life_rpg_ms_v1(me.first_frame_at), 'firstExhibitedAt', private.world_life_rpg_ms_v1(me.first_exhibited_at),
      'projectFinishedAt', private.world_life_rpg_ms_v1(me.project_finished_at)),
    'rpg', jsonb_build_object(
      'xp', '{"life.gathering":0,"life.woodcutting":0,"life.mining":0,"life.crafting":0}'::jsonb
        || coalesce((select jsonb_object_agg(s.skill_id, s.xp) from private.world_player_life_rpg_skills s where s.user_id = me.user_id), '{}'),
      'firsts', coalesce((select jsonb_object_agg(s.skill_id, true) from private.world_player_life_rpg_skills s where s.user_id = me.user_id and s.first_bonus), '{}'),
      'learned', coalesce((select jsonb_agg(t.technique_id order by c.position) from private.world_player_life_rpg_techniques t join private.world_life_rpg_techniques c using (technique_id) where t.user_id = me.user_id), '[]'),
      'counts', coalesce((select jsonb_object_agg(t.technique_id, t.progress) from private.world_player_life_rpg_techniques t where t.user_id = me.user_id and t.progress > 0), '{}'),
      'growing', coalesce((select jsonb_object_agg(n.node_id, n.regrow_ms) from private.world_player_life_rpg_nodes n join private.world_life_rpg_nodes d using (node_id)
        where n.user_id = me.user_id and n.ready_at > p_at and n.regrow_ms <> d.regrow_ms), '{}'),
      'quests', jsonb_build_object(
        'Q1', jsonb_build_object('acceptedAt', private.world_life_rpg_ms_v1(me.q1_accepted_at), 'reportedAt', private.world_life_rpg_ms_v1(me.q1_reported_at)),
        'Q2', jsonb_build_object('acceptedAt', private.world_life_rpg_ms_v1(me.q2_accepted_at), 'madeAt', private.world_life_rpg_ms_v1(me.q2_made_at), 'reportedAt', private.world_life_rpg_ms_v1(me.q2_reported_at))),
      'daily', jsonb_build_object('day', me.daily_day, 'questId', me.daily_quest_id, 'acceptedAt', private.world_life_rpg_ms_v1(me.daily_accepted_at), 'done', me.daily_done,
        'reportedAt', private.world_life_rpg_ms_v1(me.daily_reported_at),
        'expired', case when me.expired_quest_id is not null then jsonb_build_object('questId', me.expired_quest_id, 'day', me.expired_day) end),
      'tracking', me.tracking),
    'market', (select jsonb_build_object('shopId', b.shop_id, 'name', b.display_name, 'dailyCap', b.daily_cap, 'weeklyCap', b.weekly_cap,
        'day', private.world_life_rpg_day_v1(p_at), 'weekFrom', date_trunc('week', private.world_life_rpg_day_v1(p_at))::date,
        'soldToday', coalesce((select sum(s.coins) from private.world_life_rpg_sales s where s.user_id = me.user_id and s.sold_on = private.world_life_rpg_day_v1(p_at)), 0),
        'soldThisWeek', coalesce((select sum(s.coins) from private.world_life_rpg_sales s where s.user_id = me.user_id and s.week_from = date_trunc('week', private.world_life_rpg_day_v1(p_at))::date), 0),
        'prices', (select coalesce(jsonb_agg(jsonb_build_object('itemId', p.item_id, 'unitPrice', p.unit_price, 'priceVersion', p.price_version) order by p.position), '[]')
          from private.world_life_rpg_buy_prices p where p.shop_id = b.shop_id and p.status = 'ACTIVE'))
      from private.world_life_rpg_buyers b cross join private.world_life_rpg_runtime r where b.status = 'ACTIVE' and r.buying_enabled order by b.shop_id limit 1),
    'serverNow', private.world_life_rpg_ms_v1(p_at))
  from private.world_player_life_rpg me where me.user_id = p_user
$$;

-- ---- what one may do ----------------------------------------------------------------------------------------
-- Each answers { code, … } before it has written anything, or the body of the receipt after it has written
-- everything. They are called under the locks of world_life_rpg_act_v1. An error anywhere undoes all of it.
create function private.world_life_rpg_harvest_v1(p_user uuid, p_attempt uuid, p_node text, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  -- The request to begin and the one to end take different times on the way.
  c_grace_ms constant integer := 250; c_open_ms constant integer := 120000;
  v_me private.world_player_life_rpg%rowtype; v_node private.world_life_rpg_nodes%rowtype;
  v_hold integer; v_regrow integer; v_elapsed bigint; v_ready timestamptz; v_extra record; v_bonus jsonb; v_quantity integer; v_first integer; v_held integer; v_xp jsonb;
begin
  select * into v_node from private.world_life_rpg_nodes n where n.node_id = p_node and n.enabled;
  if not found then return jsonb_build_object('code', 'UNKNOWN_NODE'); end if;
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  if v_me.attempt_id is distinct from p_attempt or v_me.attempt_node_id is distinct from p_node then return jsonb_build_object('code', 'ATTEMPT_REPLACED'); end if;
  select n.ready_at into v_ready from private.world_player_life_rpg_nodes n where n.user_id = p_user and n.node_id = p_node and n.ready_at > p_at;
  if found then return jsonb_build_object('code', 'NODE_EMPTY', 'readyAt', private.world_life_rpg_ms_v1(v_ready)); end if;
  select hold_ms, regrow_ms into v_hold, v_regrow from private.world_life_rpg_rule_v1(p_user, p_node);
  if (v_me.attempt_hold_ms, v_me.attempt_regrow_ms) is distinct from (v_hold, v_regrow) then return jsonb_build_object('code', 'EFFECT_CHANGED'); end if;
  v_elapsed := private.world_life_rpg_ms_v1(p_at) - private.world_life_rpg_ms_v1(v_me.attempt_started_at);
  if v_elapsed > c_open_ms then return jsonb_build_object('code', 'ATTEMPT_EXPIRED'); end if;
  if v_elapsed < v_hold - c_grace_ms then return jsonb_build_object('code', 'TOO_EARLY', 'remainingMs', v_hold - v_elapsed); end if;
  select t.technique_id, t.progress, c.every, c.quantity into v_extra from private.world_player_life_rpg_techniques t join private.world_life_rpg_techniques c using (technique_id)
    where t.user_id = p_user and c.skill_id = v_node.skill_id and c.effect = 'EXTRA';
  if v_extra.technique_id is not null and v_extra.progress = v_extra.every - 1 then v_bonus := jsonb_build_object('techniqueId', v_extra.technique_id, 'quantity', v_extra.quantity); end if;
  v_quantity := v_node.quantity + coalesce((v_bonus->>'quantity')::integer, 0); v_held := private.world_life_rpg_held_v1(p_user, v_node.item_id);
  -- No room for the extra piece either: then nothing at all happens and the turn is kept.
  if v_held + v_quantity > 99 then return jsonb_build_object('code', 'BAG_FULL', 'itemId', v_node.item_id, 'onlyBonus', v_bonus is not null and v_held + v_node.quantity <= 99); end if;

  perform private.world_inventory_grant_v1(p_user, v_node.item_id, v_quantity, 'ACTIVITY', p_node, 'life-rpg/' || p_user || '/' || p_attempt || '/harvest', null, null);
  insert into private.world_player_life_rpg_nodes as mine(user_id, node_id, ready_at, regrow_ms) values (p_user, p_node, p_at + v_regrow * interval '1 millisecond', v_regrow)
    on conflict (user_id, node_id) do update set ready_at = excluded.ready_at, regrow_ms = excluded.regrow_ms;
  if v_extra.technique_id is not null then
    update private.world_player_life_rpg_techniques as t set progress = case when v_bonus is null then t.progress + 1 else 0 end where t.user_id = p_user and t.technique_id = v_extra.technique_id;
  end if;
  v_first := case when exists (select 1 from private.world_player_life_rpg_skills s where s.user_id = p_user and s.skill_id = v_node.skill_id and s.first_bonus) then 0 else v_node.first_xp end;
  v_xp := private.world_life_rpg_gain_v1(p_user, v_node.skill_id, v_node.xp + v_first) || jsonb_build_object('first', v_first);
  if v_first > 0 then update private.world_player_life_rpg_skills as s set first_bonus = true where s.user_id = p_user and s.skill_id = v_node.skill_id; end if;
  perform private.world_life_rpg_count_today_v1(p_user, case v_node.kind when 'FIBER_TUFT' then 'fiber' when 'PRACTICE_LOG' then 'log' when 'IRON_ORE' then 'ore' else '-' end, p_at);
  update private.world_player_life_rpg as me set first_harvest_at = coalesce(me.first_harvest_at, p_at),
    attempt_id = null, attempt_node_id = null, attempt_started_at = null, attempt_hold_ms = null, attempt_regrow_ms = null where me.user_id = p_user;
  return jsonb_build_object('nodeId', p_node, 'nodeVersion', v_node.node_version, 'grants', jsonb_build_array(jsonb_build_object('itemId', v_node.item_id, 'quantity', v_quantity)),
    'readyAt', private.world_life_rpg_ms_v1(p_at) + v_regrow, 'bonus', v_bonus, 'xp', v_xp);
end;
$$;

/* How long working on a resource takes this account now, and how long it then grows. */
create function private.world_life_rpg_rule_v1(p_user uuid, p_node text, out hold_ms integer, out regrow_ms integer)
language sql stable security definer set search_path = '' as $$
  select n.hold_ms - coalesce(sum(c.effect_ms) filter (where c.effect = 'HOLD'), 0)::integer, n.regrow_ms - coalesce(sum(c.effect_ms) filter (where c.effect = 'REGROW'), 0)::integer
  from private.world_life_rpg_nodes n
  left join (private.world_player_life_rpg_techniques t join private.world_life_rpg_techniques c using (technique_id)) on t.user_id = p_user and c.skill_id = n.skill_id
  where n.node_id = p_node group by n.node_id, n.hold_ms, n.regrow_ms
$$;

create function private.world_life_rpg_craft_v1(p_user uuid, p_request uuid, p_recipe text, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_recipe private.world_life_rpg_recipes%rowtype; v_missing jsonb; v_back record; v_returned jsonb; v_cost jsonb; v_grants jsonb; v_xp jsonb;
begin
  select * into v_recipe from private.world_life_rpg_recipes r where r.recipe_id = p_recipe and r.enabled;
  if not found then return jsonb_build_object('code', 'UNKNOWN_RECIPE'); end if;
  select jsonb_agg(c->>'itemId' order by c->>'itemId') into v_missing from jsonb_array_elements(v_recipe.consumes) c
    where private.world_life_rpg_held_v1(p_user, c->>'itemId') < (c->>'quantity')::integer;
  if v_missing is not null then return jsonb_build_object('code', 'NOT_ENOUGH', 'itemIds', v_missing); end if;
  if private.world_life_rpg_held_v1(p_user, v_recipe.output_item_id) + v_recipe.output_quantity > 99 then
    return jsonb_build_object('code', 'BAG_FULL', 'itemId', v_recipe.output_item_id, 'onlyBonus', false);
  end if;
  select t.technique_id, t.progress, c.every, c.item_id, c.quantity into v_back from private.world_player_life_rpg_techniques t join private.world_life_rpg_techniques c using (technique_id)
    where t.user_id = p_user and c.effect = 'RETURN' and c.recipe_id = p_recipe;
  if v_back.technique_id is not null and v_back.progress = v_back.every - 1 then
    v_returned := jsonb_build_object('techniqueId', v_back.technique_id, 'itemId', v_back.item_id, 'quantity', v_back.quantity);
  end if;
  -- All of the cost had to be there. What comes back never leaves the bag: an item may not go out and in at once.
  select jsonb_agg(jsonb_build_object('itemId', cost.item_id, 'quantity', cost.quantity)) into v_cost from (
    select c->>'itemId' as item_id, (c->>'quantity')::integer - case when c->>'itemId' = v_returned->>'itemId' then (v_returned->>'quantity')::integer else 0 end as quantity
    from jsonb_array_elements(v_recipe.consumes) c) cost where cost.quantity > 0;
  v_grants := jsonb_build_array(jsonb_build_object('itemId', v_recipe.output_item_id, 'quantity', v_recipe.output_quantity));

  perform private.world_inventory_mutate_v1(p_user, v_recipe.mutation_type, 'CRAFTING', p_recipe, 'life-rpg/' || p_user || '/' || p_request, jsonb_build_object('consumes', v_cost, 'grants', v_grants));
  if v_back.technique_id is not null then
    update private.world_player_life_rpg_techniques as t set progress = case when v_returned is null then t.progress + 1 else 0 end where t.user_id = p_user and t.technique_id = v_back.technique_id;
  end if;
  v_xp := private.world_life_rpg_gain_v1(p_user, 'life.crafting', v_recipe.xp);
  if v_recipe.output_item_id = 'material.woven_fabric' then perform private.world_life_rpg_count_today_v1(p_user, 'weave', p_at); end if;
  update private.world_player_life_rpg as me set
    first_cushion_at = case when v_recipe.output_item_id = 'furniture.crafted_fabric_cushion' then coalesce(me.first_cushion_at, p_at) else me.first_cushion_at end,
    first_frame_at = case when v_recipe.output_item_id = 'furniture.crafted_desk_frame' then coalesce(me.first_frame_at, p_at) else me.first_frame_at end,
    q2_made_at = case when v_recipe.output_item_id = 'furniture.crafted_desk_frame' and me.q2_accepted_at is not null then coalesce(me.q2_made_at, p_at) else me.q2_made_at end
  where me.user_id = p_user;
  return jsonb_build_object('recipeId', p_recipe, 'revision', v_recipe.revision, 'consumes', v_recipe.consumes, 'grants', v_grants, 'returned', v_returned, 'xp', v_xp);
end;
$$;

create function private.world_life_rpg_contribute_v1(p_user uuid, p_request uuid, p_item text, p_quantity integer, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_me private.world_player_life_rpg%rowtype; v_need private.world_life_rpg_project_stages%rowtype; v_left integer; v_received jsonb; v_done boolean; v_last boolean; v_xp jsonb;
begin
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  if v_me.project_finished_at is not null then return jsonb_build_object('code', 'PROJECT_FINISHED'); end if;
  select * into v_need from private.world_life_rpg_project_stages s where s.project_id = v_me.project_id and s.stage = v_me.project_stage and s.item_id = p_item;
  if not found then return jsonb_build_object('code', 'NOT_NEEDED'); end if;
  if p_quantity is null or p_quantity < 1 then return jsonb_build_object('code', 'INVALID_QUANTITY'); end if;
  v_left := v_need.quantity - coalesce((v_me.project_received->>p_item)::integer, 0);
  -- More than is needed is refused as a whole, so nobody loses material to a full pile.
  if p_quantity > v_left then return jsonb_build_object('code', case when v_left > 0 then 'OVER_NEED' else 'NOT_NEEDED' end, 'remaining', v_left); end if;
  if private.world_life_rpg_held_v1(p_user, p_item) < p_quantity then return jsonb_build_object('code', 'NOT_ENOUGH', 'itemIds', jsonb_build_array(p_item)); end if;

  perform private.world_inventory_mutate_v1(p_user, 'CONSUME', 'ACTIVITY', v_me.project_id, 'life-rpg/' || p_user || '/' || p_request,
    jsonb_build_object('consumes', jsonb_build_array(jsonb_build_object('itemId', p_item, 'quantity', p_quantity))));
  v_received := v_me.project_received || jsonb_build_object(p_item, v_need.quantity - v_left + p_quantity);
  v_done := not exists (select 1 from private.world_life_rpg_project_stages s where s.project_id = v_me.project_id and s.stage = v_me.project_stage and coalesce((v_received->>s.item_id)::integer, 0) < s.quantity);
  v_last := v_done and not exists (select 1 from private.world_life_rpg_project_stages s where s.project_id = v_me.project_id and s.stage = v_me.project_stage + 1);
  update private.world_player_life_rpg as me set project_received = case when v_done and not v_last then '{}' else v_received end,
    project_stage = case when v_done and not v_last then me.project_stage + 1 else me.project_stage end, project_contributed = me.project_contributed + p_quantity,
    project_finished_at = case when v_last then p_at end where me.user_id = p_user;
  v_xp := private.world_life_rpg_gain_v1(p_user, 'life.crafting', p_quantity * v_need.xp_each);
  return jsonb_build_object('projectId', v_me.project_id, 'stage', v_me.project_stage, 'itemId', p_item, 'quantity', p_quantity,
    'stageFinished', case when v_done then v_me.project_stage end, 'projectFinished', v_last, 'xp', v_xp);
end;
$$;

/* A new id takes a piece out of the bag; an id that lies in the room already is moved. */
create function private.world_life_rpg_place_v1(p_user uuid, p_request uuid, p_piece jsonb, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_problem text := private.world_life_rpg_placement_problem_v1(p_user, p_piece); v_id uuid; v_item text; v_there text; v_piece jsonb;
begin
  if v_problem is not null then return jsonb_build_object('code', v_problem); end if;
  v_id := (p_piece->>'id')::uuid; v_item := p_piece->>'itemId';
  v_piece := jsonb_build_object('id', v_id, 'itemId', v_item, 'surface', p_piece->>'surface', 'x', (p_piece->>'x')::float8, 'z', (p_piece->>'z')::float8, 'yaw', (p_piece->>'yaw')::float8);
  select p.item_id into v_there from private.world_player_life_rpg_placements p where p.user_id = p_user and p.placement_id = v_id;
  if found then
    if v_there <> v_item then return jsonb_build_object('code', 'INVALID_LAYOUT'); end if;
    update private.world_player_life_rpg_placements as p set surface = p_piece->>'surface', x = (p_piece->>'x')::numeric, z = (p_piece->>'z')::numeric, yaw = (p_piece->>'yaw')::numeric::smallint
      where p.user_id = p_user and p.placement_id = v_id;
    return jsonb_build_object('placement', v_piece, 'moved', true);
  end if;
  if (select count(*) from private.world_player_life_rpg_placements p where p.user_id = p_user) >= 6 then return jsonb_build_object('code', 'PLACEMENT_LIMIT'); end if;
  if private.world_life_rpg_held_v1(p_user, v_item) < 1 then return jsonb_build_object('code', 'NOT_ENOUGH', 'itemIds', jsonb_build_array(v_item)); end if;

  perform private.world_inventory_mutate_v1(p_user, 'CONSUME', 'ACTIVITY', 'life-rpg.room', 'life-rpg/' || p_user || '/' || p_request,
    jsonb_build_object('consumes', jsonb_build_array(jsonb_build_object('itemId', v_item, 'quantity', 1))));
  insert into private.world_player_life_rpg_placements(user_id, placement_id, item_id, surface, x, z, yaw)
    values (p_user, v_id, v_item, p_piece->>'surface', (p_piece->>'x')::numeric, (p_piece->>'z')::numeric, (p_piece->>'yaw')::numeric::smallint);
  if v_item = 'furniture.crafted_fabric_cushion' then update private.world_player_life_rpg as me set first_placed_at = coalesce(me.first_placed_at, p_at) where me.user_id = p_user; end if;
  return jsonb_build_object('placement', v_piece, 'moved', false);
end;
$$;

/* An illustration belongs to one placement. A null selection leaves that frame empty. */
create function private.world_life_rpg_postcard_v1(p_user uuid, p_placement uuid, p_postcard text, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_item text; v_first boolean;
begin
  if p_postcard is not null and p_postcard not in ('poi.inkyung-pond','poi.main-hall','poi.building-5','poi.main-gate') then return jsonb_build_object('code', 'INVALID_POSTCARD'); end if;
  select p.item_id into v_item from private.world_player_life_rpg_placements p where p.user_id = p_user and p.placement_id = p_placement;
  if not found then return jsonb_build_object('code', 'NOT_PLACED'); end if;
  if v_item <> 'furniture.crafted_desk_frame' then return jsonb_build_object('code', 'NOT_FRAME'); end if;
  select p_postcard is not null and me.first_exhibited_at is null into strict v_first from private.world_player_life_rpg me where me.user_id = p_user;
  update private.world_player_life_rpg_placements as p set postcard_id = p_postcard where p.user_id = p_user and p.placement_id = p_placement;
  if v_first then
    -- First look at it. Going to tell the senior is one of the things to choose afterwards.
    update private.world_player_life_rpg as me set first_exhibited_at = p_at, awaiting_goal = me.first_placed_at is not null and me.goal = 'FRAME', tracking = nullif(me.tracking, 'Q1') where me.user_id = p_user;
  end if;
  return jsonb_build_object('placementId', p_placement, 'postcardId', p_postcard, 'firstExhibit', v_first);
end;
$$;

/* Back into the bag, always: a full stack must not make a piece disappear. */
create function private.world_life_rpg_take_back_v1(p_user uuid, p_request uuid, p_placement uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_piece private.world_player_life_rpg_placements%rowtype;
begin
  delete from private.world_player_life_rpg_placements p where p.user_id = p_user and p.placement_id = p_placement returning * into v_piece;
  if not found then return jsonb_build_object('code', 'NOT_PLACED'); end if;
  perform private.world_inventory_grant_v1(p_user, v_piece.item_id, 1, 'ACTIVITY', 'life-rpg.room', 'life-rpg/' || p_user || '/' || p_request || '/back', null, null);
  return jsonb_build_object('placement', jsonb_build_object('id', v_piece.placement_id, 'itemId', v_piece.item_id, 'surface', v_piece.surface, 'x', v_piece.x::float8, 'z', v_piece.z::float8, 'yaw', v_piece.yaw));
end;
$$;

create function private.world_life_rpg_learn_v1(p_user uuid, p_technique text, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_technique private.world_life_rpg_techniques%rowtype; v_level integer; v_points integer; v_spent integer;
begin
  select * into v_technique from private.world_life_rpg_techniques t where t.technique_id = p_technique;
  if not found then return jsonb_build_object('code', 'UNKNOWN_TECHNIQUE'); end if;
  if exists (select 1 from private.world_player_life_rpg_techniques t where t.user_id = p_user and t.technique_id = p_technique) then return jsonb_build_object('code', 'ALREADY_LEARNED'); end if;
  if v_technique.required_technique_id is not null and not exists (select 1 from private.world_player_life_rpg_techniques t where t.user_id = p_user and t.technique_id = v_technique.required_technique_id) then
    return jsonb_build_object('code', 'PREREQUISITE', 'requires', v_technique.required_technique_id); end if;
  select l.level, l.points into v_level, v_points from private.world_life_rpg_level_v1(coalesce((select s.xp from private.world_player_life_rpg_skills s where s.user_id = p_user and s.skill_id = v_technique.skill_id), 0)) l;
  if v_level < v_technique.required_level then return jsonb_build_object('code', 'LEVEL_TOO_LOW', 'level', v_technique.required_level); end if;
  select coalesce(sum(c.cost), 0) into v_spent from private.world_player_life_rpg_techniques t join private.world_life_rpg_techniques c using (technique_id) where t.user_id = p_user and c.skill_id = v_technique.skill_id;
  if v_points - v_spent < v_technique.cost then return jsonb_build_object('code', 'NOT_ENOUGH_POINTS'); end if;
  insert into private.world_player_life_rpg_techniques(user_id, technique_id, learned_at) values (p_user, p_technique, p_at);
  return jsonb_build_object('techniqueId', p_technique, 'skillId', v_technique.skill_id, 'points', v_technique.cost);
end;
$$;

/* Gives the points of one skill back, and only those: XP, the first bonus, materials and growing plants stay. */
create function private.world_life_rpg_unlearn_v1(p_user uuid, p_skill text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_ids jsonb; v_points integer;
begin
  if p_skill is null or p_skill not in ('life.gathering','life.woodcutting','life.mining','life.crafting') then return jsonb_build_object('code', 'UNKNOWN_SKILL'); end if;
  select jsonb_agg(c.technique_id order by c.position), sum(c.cost) into v_ids, v_points from private.world_player_life_rpg_techniques t join private.world_life_rpg_techniques c using (technique_id)
    where t.user_id = p_user and c.skill_id = p_skill;
  if v_ids is null then return jsonb_build_object('code', 'NOTHING_LEARNED'); end if;
  delete from private.world_player_life_rpg_techniques t where t.user_id = p_user and v_ids ? t.technique_id;
  return jsonb_build_object('skillId', p_skill, 'techniqueIds', v_ids, 'points', v_points);
end;
$$;

create function private.world_life_rpg_accept_v1(p_user uuid, p_quest text, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_me private.world_player_life_rpg%rowtype;
begin
  if p_quest is null or p_quest not in ('Q1','Q2') then return jsonb_build_object('code', 'UNKNOWN_QUEST'); end if;
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  if p_quest = 'Q2' and v_me.q1_reported_at is null then return jsonb_build_object('code', 'QUEST_LOCKED'); end if;
  if (case p_quest when 'Q1' then v_me.q1_accepted_at else v_me.q2_accepted_at end) is not null then return jsonb_build_object('code', 'ALREADY_ACCEPTED'); end if;
  if p_quest = 'Q1' then update private.world_player_life_rpg as me set q1_accepted_at = p_at where me.user_id = p_user;
  else update private.world_player_life_rpg as me set q2_accepted_at = p_at where me.user_id = p_user; end if;
  return jsonb_build_object('questId', p_quest);
end;
$$;

/* `p_accepted` names the errand the question was asked about. */
create function private.world_life_rpg_report_v1(p_user uuid, p_request uuid, p_quest text, p_accepted bigint, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_me private.world_player_life_rpg%rowtype; v_accepted timestamptz; v_reported timestamptz; v_bag integer; v_ready boolean; v_handed jsonb;
begin
  if p_quest is null or p_quest not in ('Q1','Q2') then return jsonb_build_object('code', 'UNKNOWN_QUEST'); end if;
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  v_accepted := case p_quest when 'Q1' then v_me.q1_accepted_at else v_me.q2_accepted_at end;
  v_reported := case p_quest when 'Q1' then v_me.q1_reported_at else v_me.q2_reported_at end;
  if v_reported is not null then return jsonb_build_object('code', 'ALREADY_REPORTED'); end if;
  if v_accepted is null or private.world_life_rpg_ms_v1(v_accepted) is distinct from p_accepted then return jsonb_build_object('code', 'STALE_QUEST'); end if;
  if p_quest = 'Q1' then v_ready := v_me.first_placed_at is not null and v_me.first_exhibited_at is not null;
  else
    v_bag := private.world_life_rpg_held_v1(p_user, 'furniture.crafted_desk_frame');
    v_ready := v_me.q2_made_at is not null and v_bag >= 1
      and v_bag + (select count(*) from private.world_player_life_rpg_placements p where p.user_id = p_user and p.item_id = 'furniture.crafted_desk_frame') >= 2;
  end if;
  if not v_ready then return jsonb_build_object('code', 'NOT_DONE'); end if;
  if p_quest = 'Q2' then
    -- Out of the bag, never out of the room: the frame with a picture in it stays where it stands.
    v_handed := jsonb_build_object('itemId', 'furniture.crafted_desk_frame', 'quantity', 1);
    perform private.world_inventory_mutate_v1(p_user, 'CONSUME', 'QUEST', 'life-rpg.Q2', 'life-rpg/' || p_user || '/' || p_request, jsonb_build_object('consumes', jsonb_build_array(v_handed)));
    update private.world_player_life_rpg as me set q2_reported_at = p_at, tracking = nullif(me.tracking, 'Q2') where me.user_id = p_user;
  else update private.world_player_life_rpg as me set q1_reported_at = p_at, tracking = nullif(me.tracking, 'Q1') where me.user_id = p_user; end if;
  return jsonb_build_object('questId', p_quest, 'handed', v_handed, 'xp', private.world_life_rpg_gain_v1(p_user, 'life.crafting', 20));
end;
$$;

create function private.world_life_rpg_accept_daily_v1(p_user uuid, p_quest text, p_day text, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_me private.world_player_life_rpg%rowtype; v_today text := private.world_life_rpg_day_v1(p_at)::text;
begin
  if p_quest is null or p_quest not in ('D1','D2','D3') then return jsonb_build_object('code', 'UNKNOWN_QUEST'); end if;
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  if v_me.q2_reported_at is null then return jsonb_build_object('code', 'QUEST_LOCKED'); end if;
  if p_day is distinct from v_today then return jsonb_build_object('code', 'DAY_CHANGED', 'day', v_today); end if;
  if v_me.daily_quest_id is not null then return jsonb_build_object('code', 'ALREADY_ACCEPTED'); end if;
  update private.world_player_life_rpg as me set daily_quest_id = p_quest, daily_accepted_at = p_at, daily_done = '{}', expired_day = null, expired_quest_id = null where me.user_id = p_user;
  return jsonb_build_object('questId', p_quest, 'day', p_day);
end;
$$;

create function private.world_life_rpg_report_daily_v1(p_user uuid, p_quest text, p_day text, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_me private.world_player_life_rpg%rowtype; v_today text := private.world_life_rpg_day_v1(p_at)::text; v_done jsonb;
begin
  if p_day is distinct from v_today then return jsonb_build_object('code', 'DAY_CHANGED', 'day', v_today); end if;
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  if v_me.daily_quest_id is null or v_me.daily_quest_id is distinct from p_quest then return jsonb_build_object('code', 'STALE_QUEST'); end if;
  if v_me.daily_reported_at is not null then return jsonb_build_object('code', 'ALREADY_REPORTED'); end if;
  v_done := v_me.daily_done;
  if not (case p_quest when 'D1' then coalesce((v_done->>'fiber')::integer, 0) >= 4 when 'D2' then coalesce((v_done->>'log')::integer, 0) >= 1 and coalesce((v_done->>'ore')::integer, 0) >= 1
    else coalesce((v_done->>'weave')::integer, 0) >= 2 end) then return jsonb_build_object('code', 'NOT_DONE'); end if;
  update private.world_player_life_rpg as me set daily_reported_at = p_at, tracking = nullif(me.tracking, 'DAILY') where me.user_id = p_user;
  return jsonb_build_object('questId', p_quest, 'day', p_day,
    'xp', private.world_life_rpg_gain_v1(p_user, case p_quest when 'D1' then 'life.gathering' when 'D2' then 'life.woodcutting' else 'life.crafting' end, 20));
end;
$$;

/* Something without material or reward: what the chip shows next. No receipt; asking twice is the same as once. */
create function private.world_life_rpg_note_v1(p_user uuid, p_type text, p_value text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_me private.world_player_life_rpg%rowtype; v_tracking text;
begin
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  if p_type = 'GOAL' then
    if p_value is null or p_value not in ('BUILD','CUSHION','FRAME','SELL') then return jsonb_build_object('code', 'INVALID_REQUEST'); end if;
    v_tracking := case when p_value = 'FRAME' and v_me.tracking in ('Q1','Q2') then v_me.tracking end;
    if (v_me.goal, v_me.awaiting_goal, v_me.tracking) is distinct from (p_value, false, v_tracking) then
      update private.world_player_life_rpg as me set goal = p_value, awaiting_goal = false, tracking = v_tracking, revision = me.revision + 1 where me.user_id = p_user;
    end if;
    return '{}';
  end if;
  if p_value is not null and not coalesce(case p_value when 'Q1' then v_me.q1_reported_at is null when 'Q2' then v_me.q1_reported_at is not null and v_me.q2_reported_at is null
    when 'DAILY' then v_me.q2_reported_at is not null and v_me.daily_reported_at is null end, false) then return jsonb_build_object('code', 'NOT_TRACKABLE'); end if;
  if v_me.tracking is distinct from p_value then update private.world_player_life_rpg as me set tracking = p_value, revision = me.revision + 1 where me.user_id = p_user; end if;
  return '{}';
end;
$$;

-- ---- the one way in -----------------------------------------------------------------------------------------
-- Locks, in this order everywhere: life RPG of the account -> its wallet (selling only) -> its inventory. The shop
-- and the rewards also take the wallet before the inventory, so the paths cannot wait for each other in a ring.
create function private.world_life_rpg_lock_v1(p_user uuid) returns void
language sql volatile set search_path = '' as $$ select pg_advisory_xact_lock(hashtextextended('world_life_rpg:' || p_user::text, 0)) $$;

/* { ok, replayed, receipt } of an earlier request with this key, KEY_REUSED when it was another one, or null. */
create function private.world_life_rpg_replay_v1(p_user uuid, p_request uuid, p_asked jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when r.request = p_asked then jsonb_build_object('ok', true, 'replayed', true, 'receipt', r.receipt) else jsonb_build_object('ok', false, 'code', 'KEY_REUSED') end
  from private.world_life_rpg_receipts r where r.user_id = p_user and r.request_id = p_request
$$;

create function private.world_life_rpg_settle_v1(p_user uuid, p_request uuid, p_type text, p_asked jsonb, p_outcome jsonb, p_at timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_receipt jsonb := jsonb_build_object('type', p_type, 'key', p_request, 'at', private.world_life_rpg_ms_v1(p_at)) || p_outcome;
begin
  insert into private.world_life_rpg_receipts(user_id, request_id, request, receipt, created_at) values (p_user, p_request, p_asked, v_receipt, p_at);
  update private.world_player_life_rpg as me set revision = me.revision + 1, updated_at = p_at where me.user_id = p_user;
  return jsonb_build_object('ok', true, 'replayed', false, 'receipt', v_receipt);
end;
$$;

create function private.world_life_rpg_begin_v1(p_user uuid, p_attempt uuid, p_node text, p_at timestamptz default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_at timestamptz; v_me private.world_player_life_rpg%rowtype; v_hold integer; v_regrow integer; v_ready timestamptz;
begin
  perform private.world_life_rpg_lock_v1(p_user);
  v_at := date_trunc('milliseconds', coalesce(p_at, clock_timestamp()));
  perform private.world_life_rpg_open_v1(p_user, v_at);
  select * into strict v_me from private.world_player_life_rpg me where me.user_id = p_user;
  if v_me.attempt_id = p_attempt and v_me.attempt_node_id = p_node then -- asked again: the clock goes on
    return jsonb_build_object('ok', true, 'replayed', true, 'attempt', jsonb_build_object('attemptId', p_attempt, 'nodeId', p_node, 'holdMs', v_me.attempt_hold_ms, 'regrowMs', v_me.attempt_regrow_ms));
  end if;
  if v_me.attempt_id = p_attempt or exists (select 1 from private.world_life_rpg_receipts r where r.user_id = p_user and r.request_id = p_attempt) then return jsonb_build_object('ok', false, 'code', 'KEY_REUSED'); end if;
  if not exists (select 1 from private.world_life_rpg_nodes n where n.node_id = p_node and n.enabled) then return jsonb_build_object('ok', false, 'code', 'UNKNOWN_NODE'); end if;
  select n.ready_at into v_ready from private.world_player_life_rpg_nodes n where n.user_id = p_user and n.node_id = p_node and n.ready_at > v_at;
  if found then return jsonb_build_object('ok', false, 'code', 'NODE_EMPTY', 'readyAt', private.world_life_rpg_ms_v1(v_ready)); end if;
  select hold_ms, regrow_ms into v_hold, v_regrow from private.world_life_rpg_rule_v1(p_user, p_node);
  update private.world_player_life_rpg as me set attempt_id = p_attempt, attempt_node_id = p_node, attempt_started_at = v_at, attempt_hold_ms = v_hold, attempt_regrow_ms = v_regrow where me.user_id = p_user;
  return jsonb_build_object('ok', true, 'replayed', false, 'attempt', jsonb_build_object('attemptId', p_attempt, 'nodeId', p_node, 'holdMs', v_hold, 'regrowMs', v_regrow));
end;
$$;

create function private.world_life_rpg_act_v1(p_user uuid, p_request uuid, p_type text, p_payload jsonb, p_at timestamptz default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_at timestamptz; v_asked jsonb := jsonb_build_object('type', p_type, 'payload', p_payload); v_before jsonb; v_outcome jsonb; v_keys text[]; v_place uuid;
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  c_number constant text := '^[0-9]{1,15}$';
begin
  v_keys := case p_type when 'HARVEST' then array['nodeId'] when 'CRAFT' then array['recipeId'] when 'CONTRIBUTE' then array['itemId','quantity'] when 'PLACE' then array['placement']
    when 'POSTCARD' then array['placementId','postcardId'] when 'TAKE_BACK' then array['placementId'] when 'LEARN' then array['techniqueId'] when 'UNLEARN' then array['skillId']
    when 'ACCEPT' then array['questId'] when 'REPORT' then array['acceptedAt','questId'] when 'ACCEPT_DAILY' then array['day','questId'] when 'REPORT_DAILY' then array['day','questId']
    when 'GOAL' then array['goal'] when 'TRACK' then array['id'] end;
  if p_request is null or v_keys is null or p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text) > 1024
    or (select array_agg(k order by k) from jsonb_object_keys(p_payload) k) is distinct from v_keys then return jsonb_build_object('ok', false, 'code', 'INVALID_REQUEST'); end if;
  if p_payload ? 'quantity' and (jsonb_typeof(p_payload->'quantity') <> 'number' or p_payload->>'quantity' !~ '^[0-9]{1,6}$') then return jsonb_build_object('ok', false, 'code', 'INVALID_QUANTITY'); end if;
  if p_payload ? 'acceptedAt' and p_payload->>'acceptedAt' !~ c_number then return jsonb_build_object('ok', false, 'code', 'STALE_QUEST'); end if;
  if p_payload ? 'placementId' then
    if p_payload->>'placementId' !~ c_uuid then return jsonb_build_object('ok', false, 'code', 'NOT_PLACED'); end if;
    v_place := (p_payload->>'placementId')::uuid;
  end if;
  perform private.world_life_rpg_lock_v1(p_user);
  perform pg_advisory_xact_lock(hashtextextended('world_inventory:' || p_user::text, 0));
  v_at := date_trunc('milliseconds', coalesce(p_at, clock_timestamp()));
  perform private.world_life_rpg_open_v1(p_user, v_at);
  if p_type in ('GOAL','TRACK') then
    v_outcome := private.world_life_rpg_note_v1(p_user, p_type, p_payload->>v_keys[1]);
    return jsonb_build_object('ok', not v_outcome ? 'code', 'replayed', false, 'receipt', null) || v_outcome;
  end if;
  v_before := private.world_life_rpg_replay_v1(p_user, p_request, v_asked);
  if v_before is not null then return v_before; end if;
  v_outcome := case p_type
    when 'HARVEST' then private.world_life_rpg_harvest_v1(p_user, p_request, p_payload->>'nodeId', v_at)
    when 'CRAFT' then private.world_life_rpg_craft_v1(p_user, p_request, p_payload->>'recipeId', v_at)
    when 'CONTRIBUTE' then private.world_life_rpg_contribute_v1(p_user, p_request, p_payload->>'itemId', (p_payload->>'quantity')::integer, v_at)
    when 'PLACE' then private.world_life_rpg_place_v1(p_user, p_request, p_payload->'placement', v_at)
    when 'POSTCARD' then private.world_life_rpg_postcard_v1(p_user, v_place, p_payload->>'postcardId', v_at)
    when 'TAKE_BACK' then private.world_life_rpg_take_back_v1(p_user, p_request, v_place)
    when 'LEARN' then private.world_life_rpg_learn_v1(p_user, p_payload->>'techniqueId', v_at)
    when 'UNLEARN' then private.world_life_rpg_unlearn_v1(p_user, p_payload->>'skillId')
    when 'ACCEPT' then private.world_life_rpg_accept_v1(p_user, p_payload->>'questId', v_at)
    when 'REPORT' then private.world_life_rpg_report_v1(p_user, p_request, p_payload->>'questId', (p_payload->>'acceptedAt')::bigint, v_at)
    when 'ACCEPT_DAILY' then private.world_life_rpg_accept_daily_v1(p_user, p_payload->>'questId', p_payload->>'day', v_at)
    when 'REPORT_DAILY' then private.world_life_rpg_report_daily_v1(p_user, p_payload->>'questId', p_payload->>'day', v_at) end;
  if v_outcome ? 'code' then return jsonb_build_object('ok', false) || v_outcome; end if;
  return private.world_life_rpg_settle_v1(p_user, p_request, p_type, v_asked, v_outcome, v_at);
end;
$$;

/* Goods out, coins in, receipt and sale: one transaction. The price is the server's; the version only says which price was on the screen. */
create function private.world_life_rpg_sell_v1(p_user uuid, p_request uuid, p_shop text, p_item text, p_quantity integer, p_price_version integer, p_at timestamptz default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_at timestamptz; v_asked jsonb := jsonb_build_object('type', 'SELL', 'payload', jsonb_build_object('shopId', p_shop, 'itemId', p_item, 'quantity', p_quantity, 'priceVersion', p_price_version));
  v_before jsonb; v_buyer private.world_life_rpg_buyers%rowtype; v_price private.world_life_rpg_buy_prices%rowtype; v_day date; v_week date; v_coins bigint; v_today bigint; v_this_week bigint; v_left bigint; v_wallet jsonb; v_done jsonb;
begin
  if p_request is null or p_shop is null or p_item is null or p_price_version is null then return jsonb_build_object('ok', false, 'code', 'INVALID_REQUEST'); end if;
  if p_quantity is null or p_quantity not between 1 and 105 then return jsonb_build_object('ok', false, 'code', 'INVALID_QUANTITY'); end if;
  perform private.world_life_rpg_lock_v1(p_user);
  perform 1 from private.world_wallets w where w.user_id = p_user and w.currency_id = 'currency.induck_coin' for update;
  perform pg_advisory_xact_lock(hashtextextended('world_inventory:' || p_user::text, 0));
  v_at := date_trunc('milliseconds', coalesce(p_at, clock_timestamp()));
  perform private.world_life_rpg_open_v1(p_user, v_at);
  v_before := private.world_life_rpg_replay_v1(p_user, p_request, v_asked);
  if v_before is not null then return v_before; end if;
  if not exists (select 1 from private.world_life_rpg_runtime r where r.buying_enabled) then return jsonb_build_object('ok', false, 'code', 'BUYING_CLOSED'); end if;
  select * into v_buyer from private.world_life_rpg_buyers b where b.shop_id = p_shop and b.status = 'ACTIVE';
  if not found then return jsonb_build_object('ok', false, 'code', 'BUYING_CLOSED'); end if;
  select * into v_price from private.world_life_rpg_buy_prices p where p.shop_id = p_shop and p.item_id = p_item and p.status = 'ACTIVE';
  -- No money machine: whatever a shop sells for less than this is not bought back.
  if not found or exists (select 1 from private.world_shop_listings l where l.item_id = p_item and l.status = 'ACTIVE' and l.price < v_price.unit_price * l.quantity) then
    return jsonb_build_object('ok', false, 'code', 'NOT_BOUGHT'); end if;
  if v_price.price_version <> p_price_version then return jsonb_build_object('ok', false, 'code', 'PRICE_CHANGED', 'unitPrice', v_price.unit_price, 'priceVersion', v_price.price_version); end if;
  if private.world_life_rpg_held_v1(p_user, p_item) < p_quantity then return jsonb_build_object('ok', false, 'code', 'NOT_ENOUGH', 'itemIds', jsonb_build_array(p_item)); end if;
  v_day := private.world_life_rpg_day_v1(v_at); v_week := date_trunc('week', v_day)::date; v_coins := v_price.unit_price * p_quantity;
  select coalesce(sum(s.coins) filter (where s.sold_on = v_day), 0), coalesce(sum(s.coins), 0) into v_today, v_this_week from private.world_life_rpg_sales s where s.user_id = p_user and s.week_from = v_week;
  v_left := greatest(0, least(v_buyer.daily_cap - v_today, v_buyer.weekly_cap - v_this_week));
  -- Never a part of what was confirmed: the whole sale, or none of it and how many would fit.
  if v_coins > v_left then return jsonb_build_object('ok', false, 'code', 'CAP_REACHED', 'left', v_left, 'most', v_left / v_price.unit_price, 'weekly', v_buyer.weekly_cap - v_this_week < v_buyer.daily_cap - v_today); end if;

  perform private.world_inventory_mutate_v1(p_user, 'CONSUME', 'SHOP', p_shop, 'life-rpg/' || p_user || '/' || p_request, jsonb_build_object('consumes', jsonb_build_array(jsonb_build_object('itemId', p_item, 'quantity', p_quantity))));
  v_wallet := private.world_wallet_apply_v1(p_user, 'currency.induck_coin', v_coins, 'REWARD', 'life_shop_sale', p_shop || '/' || p_item, 'life-rpg/' || p_user || '/' || p_request, null);
  v_done := private.world_life_rpg_settle_v1(p_user, p_request, 'SELL', v_asked, jsonb_build_object('shopId', p_shop, 'itemId', p_item, 'quantity', p_quantity, 'unitPrice', v_price.unit_price,
    'priceVersion', v_price.price_version, 'coins', v_coins, 'balanceAfter', (v_wallet->>'balanceAfter')::bigint, 'day', v_day), v_at);
  insert into private.world_life_rpg_sales(user_id, request_id, shop_id, item_id, quantity, unit_price, price_version, coins, sold_on, week_from, wallet_transaction_id, created_at)
    values (p_user, p_request, p_shop, p_item, p_quantity, v_price.unit_price, v_price.price_version, v_coins, v_day, v_week, (v_wallet->>'transactionId')::uuid, v_at);
  return v_done;
end;
$$;

-- ---- for a signed-in account ---------------------------------------------------------------------------------
/* The caller, a permanent account that is not banned; null while the stage is closed. Guests never get here. */
create function private.world_life_rpg_caller_v1() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, true) then raise exception 'PERMANENT_ACCOUNT_REQUIRED' using errcode = '42501'; end if;
  if not private.world_inventory_account_ok_v1(v_user) then raise exception 'ACCOUNT_UNAVAILABLE' using errcode = '42501'; end if;
  return case when exists (select 1 from private.world_life_rpg_runtime r where r.progress_enabled) then v_user end;
end;
$$;

create function public.get_my_world_life_rpg_v1() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := private.world_life_rpg_caller_v1(); v_at timestamptz := date_trunc('milliseconds', clock_timestamp());
begin
  if v_user is null then return jsonb_build_object('ok', false, 'code', 'CLOSED'); end if;
  perform private.world_life_rpg_open_v1(v_user, v_at);
  return jsonb_build_object('ok', true, 'state', private.world_life_rpg_state_v1(v_user, v_at));
end;
$$;

create function public.start_my_world_life_rpg_harvest_v1(p_attempt_id uuid, p_node_id text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := private.world_life_rpg_caller_v1(); v_answer jsonb;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'code', 'CLOSED'); end if;
  if p_attempt_id is null or p_node_id is null or char_length(p_node_id) > 80 then return jsonb_build_object('ok', false, 'code', 'INVALID_REQUEST'); end if;
  v_answer := private.world_life_rpg_begin_v1(v_user, p_attempt_id, p_node_id);
  return v_answer || jsonb_build_object('state', private.world_life_rpg_state_v1(v_user, clock_timestamp()));
end;
$$;

create function public.act_my_world_life_rpg_v1(p_request_id uuid, p_type text, p_payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := private.world_life_rpg_caller_v1(); v_answer jsonb;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'code', 'CLOSED'); end if;
  v_answer := private.world_life_rpg_act_v1(v_user, p_request_id, p_type, p_payload);
  return v_answer || jsonb_build_object('state', private.world_life_rpg_state_v1(v_user, clock_timestamp()));
end;
$$;

create function public.sell_my_world_life_rpg_item_v1(p_request_id uuid, p_shop_id text, p_item_id text, p_quantity integer, p_price_version integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := private.world_life_rpg_caller_v1(); v_answer jsonb;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'code', 'CLOSED'); end if;
  v_answer := private.world_life_rpg_sell_v1(v_user, p_request_id, p_shop_id, p_item_id, p_quantity, p_price_version);
  return v_answer || jsonb_build_object('state', private.world_life_rpg_state_v1(v_user, clock_timestamp()));
end;
$$;

do $$
declare v_function regprocedure;
begin
  for v_function in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname like 'world\_life\_rpg\_%' or n.nspname = 'public' and p.proname in
      ('get_my_world_life_rpg_v1','start_my_world_life_rpg_harvest_v1','act_my_world_life_rpg_v1','sell_my_world_life_rpg_item_v1') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_function);
  end loop;
end;
$$;
grant execute on function public.get_my_world_life_rpg_v1() to authenticated;
grant execute on function public.start_my_world_life_rpg_harvest_v1(uuid, text) to authenticated;
grant execute on function public.act_my_world_life_rpg_v1(uuid, text, jsonb) to authenticated;
grant execute on function public.sell_my_world_life_rpg_item_v1(uuid, text, text, integer, integer) to authenticated;
