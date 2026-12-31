-- Align VIP monthly advertising entitlement with the approved package policy.
-- VIP includes zero monthly ads; PREMIUM includes 4 and BUSINESS includes 12.
update public.marketplace_plan_catalog
set feature_matrix = jsonb_set(coalesce(feature_matrix, '{}'::jsonb), '{monthly_ads}', '0'::jsonb, true),
    updated_at = now()
where plan_code = 'vip'
  and is_active = true
  and coalesce(feature_matrix->>'monthly_ads', '') <> '0';
