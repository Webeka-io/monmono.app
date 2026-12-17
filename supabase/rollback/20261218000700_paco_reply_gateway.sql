-- Fermer les nouvelles réservations v4 en gardant les tarifs, historiques,
-- preuves et rapprochements. Laisser terminer les requêtes déjà parties.
-- Pour rouvrir, appliquer restore_paco_reply_gateway.sql après vérification
-- des droits et des plafonds.
create or replace function paco_finance.reply_funded(
  env text, wallet text, stamp timestamptz, chars int, budget jsonb
) returns boolean language sql stable set search_path='' as $$ select false $$;
