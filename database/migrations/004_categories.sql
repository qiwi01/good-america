-- 004_categories.sql
-- The three published plans each map to a sector. Extend the offerings
-- category enum so the plan model can carry 'energy_oil' and 'crypto_mining'
-- alongside the original values (kept for backward compatibility).

ALTER TABLE offerings DROP CONSTRAINT IF EXISTS offerings_category_check;
ALTER TABLE offerings ADD CONSTRAINT offerings_category_check
  CHECK (category IN (
    'real_estate','private_funds','retirement','legal_support',
    'energy_oil','crypto_mining'
  ));
