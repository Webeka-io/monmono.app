-- Colonnes de lecture nécessaires au contrôle des droits et aux coûts de Paco.
-- Les anciens abonnements de test de work gardent leur échéance. Aucun ajout
-- de contrat, de facture ou de crédit et aucun changement de sync_billing.
alter table public.entitlements
  add column stripe_mode text not null default 'test' check(stripe_mode in ('test','live')),
  add column cancel_at_period_end boolean not null default false,
  add column cancel_at timestamptz,
  add column invoice_id text,
  add column paid_from timestamptz,
  add column paid_until timestamptz,
  add column offer_code text check(offer_code in ('premium_1m','premium_3m','premium_6m')),
  add column billing_anchor timestamptz,
  add constraint paid_interval check(paid_from is null or paid_until>paid_from);

create schema billing_private;
revoke all on schema billing_private from public,anon,authenticated,service_role;
