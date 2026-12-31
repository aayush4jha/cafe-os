-- Demo data for Cafe OS.
-- 1) Sign up at /signup to create your organisation
-- 2) Find your org id:        select id, name from organizations;
-- 3) Search-and-replace `__ORG_ID__` below with that UUID (quotes and all)
-- 4) Run the whole file in the Supabase SQL editor.

do $$
declare
  v_org uuid := '__ORG_ID__';     -- <-- REPLACE ME
  v_branch uuid;
  v_cat_coffee uuid; v_cat_tea uuid; v_cat_food uuid;
  v_station_bev uuid; v_station_hot uuid;
  v_item_capp uuid; v_item_latte uuid; v_item_chai uuid; v_item_sand uuid;
  v_sup_dairy uuid; v_sup_beans uuid;
  v_inv_coffee uuid; v_inv_milk uuid; v_inv_sugar uuid; v_inv_cup uuid;
  v_exp_cat_rent uuid; v_exp_cat_salary uuid;
  v_chk_opening uuid;
  v_recipe uuid;
  v_menu_item uuid;
begin
  select id into v_branch from branches where organization_id = v_org order by created_at limit 1;
  if v_branch is null then
    raise exception 'No branch for org %. Did you replace __ORG_ID__ with your real UUID?', v_org;
  end if;

  -- Categories
  insert into menu_categories (organization_id, name, sort_order) values
    (v_org, 'Coffee', 1), (v_org, 'Tea', 2), (v_org, 'Food', 3)
  returning id into v_cat_coffee;  -- captures the first; fetch others explicitly:
  select id into v_cat_coffee from menu_categories where organization_id = v_org and name = 'Coffee';
  select id into v_cat_tea    from menu_categories where organization_id = v_org and name = 'Tea';
  select id into v_cat_food   from menu_categories where organization_id = v_org and name = 'Food';

  -- Stations
  insert into kitchen_stations (organization_id, branch_id, name, kind) values
    (v_org, v_branch, 'Barista', 'beverage'),
    (v_org, v_branch, 'Hot kitchen', 'hot_kitchen');
  select id into v_station_bev from kitchen_stations where organization_id = v_org and name = 'Barista';
  select id into v_station_hot from kitchen_stations where organization_id = v_org and name = 'Hot kitchen';

  -- Suppliers
  insert into suppliers (organization_id, name, phone) values
    (v_org, 'Daily Dairy', '+91 98765 11111'),
    (v_org, 'Bean Trail Roasters', '+91 98765 22222');
  select id into v_sup_dairy from suppliers where organization_id = v_org and name = 'Daily Dairy';
  select id into v_sup_beans from suppliers where organization_id = v_org and name = 'Bean Trail Roasters';

  -- Inventory (unit_cost_minor is paise per unit; opening stock set directly)
  insert into inventory_items (organization_id, name, unit, unit_cost_minor, min_stock, current_stock, supplier_id) values
    (v_org, 'Coffee beans',     'g',      8,  200,  3000, v_sup_beans),
    (v_org, 'Milk',             'ml',     5, 2000, 15000, v_sup_dairy),
    (v_org, 'Sugar',            'g',      2,  200,  2000, null),
    (v_org, 'Paper cup 240ml',  'piece', 200, 100,   500, null);
  select id into v_inv_coffee from inventory_items where organization_id = v_org and name = 'Coffee beans';
  select id into v_inv_milk   from inventory_items where organization_id = v_org and name = 'Milk';
  select id into v_inv_sugar  from inventory_items where organization_id = v_org and name = 'Sugar';
  select id into v_inv_cup    from inventory_items where organization_id = v_org and name = 'Paper cup 240ml';

  -- Menu items
  insert into menu_items (organization_id, category_id, station_id, name, description, price_minor, tax_percent, packaging_cost_minor) values
    (v_org, v_cat_coffee, v_station_bev, 'Cappuccino',    'Espresso + steamed milk + foam', 18000, 5, 200),
    (v_org, v_cat_coffee, v_station_bev, 'Latte',         'Smooth espresso with steamed milk', 19000, 5, 200),
    (v_org, v_cat_tea,    v_station_bev, 'Masala chai',   'Our house blend, slow-brewed', 9000, 5, 200),
    (v_org, v_cat_food,   v_station_hot, 'Veg sandwich',  'Grilled, with chutney & chips', 22000, 5, 500);
  select id into v_item_capp  from menu_items where organization_id = v_org and name = 'Cappuccino';
  select id into v_item_latte from menu_items where organization_id = v_org and name = 'Latte';
  select id into v_item_chai  from menu_items where organization_id = v_org and name = 'Masala chai';
  select id into v_item_sand  from menu_items where organization_id = v_org and name = 'Veg sandwich';

  -- Recipes for the two coffees
  for v_menu_item in select unnest(array[v_item_capp, v_item_latte]) loop
    insert into recipes (menu_item_id) values (v_menu_item) returning id into v_recipe;
    insert into recipe_ingredients (recipe_id, inventory_item_id, quantity, unit) values
      (v_recipe, v_inv_coffee, 18, 'g'),
      (v_recipe, v_inv_milk,  180, 'ml'),
      (v_recipe, v_inv_sugar,   5, 'g'),
      (v_recipe, v_inv_cup,     1, 'piece');
  end loop;

  -- Recipe for chai
  insert into recipes (menu_item_id) values (v_item_chai) returning id into v_recipe;
  insert into recipe_ingredients (recipe_id, inventory_item_id, quantity, unit) values
    (v_recipe, v_inv_milk,  120, 'ml'),
    (v_recipe, v_inv_sugar,  10, 'g'),
    (v_recipe, v_inv_cup,     1, 'piece');

  -- Tables
  insert into tables (organization_id, branch_id, name, seats, area) values
    (v_org, v_branch, 'T1', 2, 'Main'),
    (v_org, v_branch, 'T2', 2, 'Main'),
    (v_org, v_branch, 'T3', 4, 'Main'),
    (v_org, v_branch, 'T4', 4, 'Patio');

  -- Expense categories + a couple of sample expenses
  insert into expense_categories (organization_id, name) values
    (v_org, 'Rent'), (v_org, 'Salaries'), (v_org, 'Electricity'), (v_org, 'Water');
  select id into v_exp_cat_rent   from expense_categories where organization_id = v_org and name = 'Rent';
  select id into v_exp_cat_salary from expense_categories where organization_id = v_org and name = 'Salaries';

  insert into expenses (organization_id, category_id, amount_minor, vendor, description, occurred_on, payment_method, status)
  values
    (v_org, v_exp_cat_rent,   8000000, 'Landlord', 'Monthly rent',     current_date - 5, 'upi', 'approved'),
    (v_org, v_exp_cat_salary, 12000000, null,      'Staff salaries',   current_date - 2, 'upi', 'approved');

  -- Opening checklist
  insert into checklist_templates (organization_id, name, kind) values (v_org, 'Opening checklist', 'opening')
  returning id into v_chk_opening;
  insert into checklist_template_items (template_id, label, sort_order) values
    (v_chk_opening, 'Turn on coffee machine',            1),
    (v_chk_opening, 'Check refrigerator temperature',    2),
    (v_chk_opening, 'Verify milk stock',                 3),
    (v_chk_opening, 'Clean tables',                      4),
    (v_chk_opening, 'Check POS',                         5),
    (v_chk_opening, 'Verify cash float',                 6);
end $$;
