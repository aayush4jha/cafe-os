# Seed data

`demo.sql` seeds a working cafe: four menu items with recipes, four tables, two suppliers, four inventory items, two kitchen stations, two expense categories, two sample expenses, and an opening checklist. Run it **after** signing up (so your organisation exists).

## Steps

1. Sign up at `/signup`.
2. Find your organisation id in the SQL editor:
   ```sql
   select id, name from organizations;
   ```
3. Open `demo.sql`, replace the literal `__ORG_ID__` with that UUID (keep the quotes), and run the file.

Run only once per org — re-running will create duplicates.
