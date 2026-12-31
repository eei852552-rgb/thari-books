
update public.thari_bot_registry
set status='active',
    access_scope=jsonb_set(
      jsonb_set(
        jsonb_set(coalesce(access_scope,'{}'::jsonb),'{execution_enabled}','true'::jsonb,true),
        '{worker_type}','"primary_customer_facing_bot"'::jsonb,true
      ),
      '{deployment_state}','"production_active"'::jsonb,true
    ),
    updated_at=now()
where bot_code='store_bot';

update public.thari_bot_registry
set status='planned',
    access_scope=jsonb_set(
      jsonb_set(coalesce(access_scope,'{}'::jsonb),'{execution_enabled}','false'::jsonb,true),
      '{deployment_state}','"disabled_pending_approval"'::jsonb,true
    ),
    updated_at=now()
where bot_code in ('admin_control_bot','catalog_manager_bot','copyright_content_bot','image_quality_bot','marketing_bot','nova_intelligence_bot');
