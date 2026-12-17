-- Optional Studio installation. Keep historical provider rows untouched.
do $$
begin
  if to_regclass('studio.paco_costs') is not null then
    create unique index if not exists paco_studio_gateway_generation
      on studio.paco_costs ((details->>'scope'), (details->>'generationId'))
      where details->>'gateway'='true' and details ? 'generationId';
    create index if not exists paco_studio_gateway_pending
      on studio.paco_costs ((details->>'context'), (details->>'scope'), created_at)
      where details->>'gateway'='true' and details ? 'generationId' and settled_at is null;
  end if;
end
$$;
