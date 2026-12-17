-- Base locale jetable uniquement. Le lanceur encadre ce fichier par BEGIN et ROLLBACK.
-- Les RPC manipulent des données fictives en mode test, sans service externe.
do $droits$
declare
  signature text;
  acteur text;
  autorise text;
begin
  foreach signature in array array[
    'public.billing_checkout(uuid,text,text,jsonb)',
    'public.sync_billing_state(text,text,text,integer,text,jsonb)',
    'public.marketing_action(text,jsonb)',
    'marketing_private.marketing_action(text,jsonb)',
    'public.invoice_book(text,jsonb)',
    'public.paco_cost_action(text,text,jsonb)',
    'public.contract_action(text,text,jsonb)',
    'profit_private.write_records(uuid,text,jsonb)',
    'profit_private.read_records(uuid,text)',
    'profit_private.participation(uuid,timestamptz,timestamptz)'
  ] loop
    autorise := case when signature like 'public.%' then 'service_role'
                     when signature like 'profit_private.%' then 'paco_admin'
                     else 'aucun' end;
    foreach acteur in array array['anon','authenticated','service_role','paco_admin','paco_worker','paco_make'] loop
      if has_function_privilege(acteur, signature, 'EXECUTE') is distinct from (acteur = autorise) then
        raise exception 'Droit EXECUTE inattendu pour % sur %', acteur, signature;
      end if;
    end loop;
  end loop;
end;
$droits$;

do $finance$
declare
  eleve uuid := gen_random_uuid();
  responsable uuid := gen_random_uuid();
  editeur uuid := gen_random_uuid();
  suffixe text := replace(eleve::text, '-', '');
  compte text := 'acct_' || suffixe;
  client_id text := 'cus_' || suffixe;
  facture text := 'in_' || suffixe;
  abonnement text := 'sub_' || suffixe;
  evenement text := 'evt_' || suffixe;
  debut timestamptz := now();
  fin timestamptz := debut + interval '90 days';
  offre jsonb := jsonb_build_object('account', compte, 'terms', 'test-v1', 'offer', 'premium_3m');
  enveloppe jsonb := jsonb_build_object('mode','test','account',compte,'customer',client_id,'event',evenement);
  usager jsonb := jsonb_build_object('user',eleve);
  reservation jsonb;
  reprise jsonb;
  periode jsonb;
  lecture jsonb;
  etat jsonb;
  lot jsonb;
  ticket jsonb;
  rejets bigint;
begin
  insert into auth.users(id, created_at, email, email_confirmed_at, is_anonymous)
  select ident, debut, ident::text || '@example.invalid', debut, false
  from unnest(array[eleve, responsable, editeur]) ident;
  insert into studio.studio_members(user_id, role) values (responsable,'admin'), (editeur,'editor');

  -- Lot 1. Une seule réservation, aucune période accordée sur la seule acceptation.
  reservation := public.billing_checkout(eleve,'test','checkout',offre);
  if reservation->>'lease' is null or reservation->>'key' is null
     or public.billing_checkout(eleve,'test','checkout',offre) is not null then
    raise exception 'Réservation absente ou double réservation';
  end if;
  perform public.billing_checkout(eleve,'test','attach',reservation || jsonb_build_object('customer',client_id));
  perform public.billing_checkout(eleve,'test','release',reservation);
  begin
    perform public.billing_checkout(eleve,'test','checkout',offre || '{"terms":"test-v2"}');
    raise exception 'Modification des CGV acceptée sur une tentative en cours';
  exception when raise_exception then
    if sqlerrm <> 'billing_terms_changed' then raise; end if;
  end;
  begin
    perform public.billing_checkout(eleve,'test','checkout',offre || '{"account":"acct_wrong"}');
    raise exception 'Autre compte Stripe accepté';
  exception when raise_exception then
    if sqlerrm <> 'billing_contract' then raise; end if;
  end;
  reprise := public.billing_checkout(eleve,'test','checkout',offre);
  if reprise->>'key' is distinct from reservation->>'key'
     or reprise->>'customerId' is distinct from client_id
     or (select count(*) from billing_private.acceptances where student=eleve) <> 1
     or exists(select from public.entitlements where user_id=eleve and paid_until is not null) then
    raise exception 'Reprise de la tentative ou unicité de la preuve incorrecte';
  end if;
  perform public.billing_checkout(eleve,'test','release',reprise);
  periode := jsonb_build_object('mode','test','stripe_account',compte,'offer_code','premium_3m',
    'status','active','subscription_id',abonnement,'invoice_id',facture,'price_id','price_' || suffixe,
    'current_period_start',debut,'current_period_end',fin,'billing_anchor',debut);
  begin
    perform public.sync_billing_state(evenement,'invoice.paid',client_id,0,'test',periode || '{"stripe_account":"acct_wrong"}');
    raise exception 'Synchronisation avec le mauvais marchand';
  exception when raise_exception then
    if sqlerrm <> 'billing_mode' then raise; end if;
  end;
  etat := public.sync_billing_state(evenement,'invoice.paid',client_id,0,'test',periode);
  if etat->>'result' is distinct from 'saved' then raise exception 'Période fictive refusée'; end if;
  etat := public.sync_billing_state(evenement,'invoice.paid',client_id,0,'test',periode);
  if etat->>'result' is distinct from 'duplicate'
     or not exists(select from public.entitlements where user_id=eleve and sync_revision=1
                   and offer_code='premium_3m' and billing_anchor=debut and paid_until=fin) then
    raise exception 'Rejeu non idempotent de la période trimestrielle';
  end if;

  -- Lot 3. Le contrôle du montant précède la délégation à la fonction marketing privée.
  select coalesce(max(count),0) into rejets from marketing_private.totals
    where event='server' and result='skipped' and reason='invalid_amount';
  etat := public.marketing_action('checkout',usager || '{"amount":1}');
  if etat is distinct from '{}'::jsonb or not exists(
    select from marketing_private.totals where event='server' and result='skipped'
      and reason='invalid_amount' and count=rejets+1
  ) then raise exception 'Montant marketing incorrect non rejeté'; end if;
  etat := public.marketing_action('read',jsonb_build_object('ref',suffixe || suffixe));
  if etat->>'choice' is distinct from 'unknown' then raise exception 'Consentement implicite'; end if;
  if public.invoice_book('peek',enveloppe || '{"account":"acct_wrong"}') is distinct from '{"pending":true}'::jsonb
    or public.invoice_book('targets',enveloppe || '{"account":"acct_wrong"}') is distinct from '[]'::jsonb then
    raise exception 'Client visible depuis un autre compte marchand';
  end if;
  lecture := public.invoice_book('load',enveloppe);
  if lecture->>'owner' is null or lecture->>'revision' is distinct from '0' then
    raise exception 'Propriétaire ou révision initiale du registre incorrecte';
  end if;
  lot := enveloppe || lecture || jsonb_build_object('sales', jsonb_build_array(jsonb_build_object(
    'charge','ch_' || suffixe,'alert',false,'fact',jsonb_build_object(
      'account',lecture->>'owner','offer','premium_3m','subscription',abonnement,
      'id',facture,'at',debut,'start',debut,'end',fin,'gross',2499))));
  if public.invoice_book('save',lot) is distinct from '{"count":1}'::jsonb then
    raise exception 'Facture fictive non enregistrée';
  end if;
  if public.invoice_book('save',lot) is distinct from '{"duplicate":true}'::jsonb
     or public.invoice_book('save',lot - 'event') is distinct from '{"conflict":true}'::jsonb then
    raise exception 'Rejeu ou révision périmée du registre accepté';
  end if;
  etat := public.invoice_book('facts',enveloppe);
  if jsonb_array_length(etat->'invoices') is distinct from 1
     or etat#>>'{invoices,0,gross}' is distinct from '2499'
     or etat->>'pending' is distinct from '0'
     or public.invoice_book('facts',enveloppe || jsonb_build_object('account',compte || 'B'))->'invoices' is distinct from '[]'::jsonb then
    raise exception 'Doublon, montant, rapprochement ou cloisonnement du registre incorrect';
  end if;

  -- Lot 4. Aucun tarif simulé n'est créé. Les demandes de rétractation restent sans effet financier.
  etat := public.paco_cost_action('test','reserve',usager || jsonb_build_object(
    'operation',gen_random_uuid(),'bucket','text','feature','chat','vendor','openai',
    'model','gpt-4.1-mini','currency','USD','tier','premium','max',50000));
  if etat is distinct from '{"ok":false,"reason":"price"}'::jsonb then
    raise exception 'Réservation Paco possible sans tarif';
  end if;
  begin
    perform public.paco_cost_action('test','dashboard',jsonb_build_object('user',editeur));
    raise exception 'Tableau des coûts accessible à un éditeur';
  exception when raise_exception then
    if sqlerrm <> 'admin_required' then raise; end if;
  end;
  etat := public.contract_action('test','status',usager);
  if etat->>'available' is distinct from 'true' then raise exception 'Rétractation indisponible'; end if;
  usager := usager || jsonb_build_object('version',etat->'version','terms','test-v1');
  ticket := public.contract_action('test','submit',usager);
  etat := public.contract_action('test','submit',usager);
  if ticket#>>'{ticket,id}' is null or ticket#>>'{ticket,id}' is distinct from etat#>>'{ticket,id}'
     or etat#>>'{ticket,state}' is distinct from 'pending'
     or not exists(select from public.entitlements where user_id=eleve and status='active' and paid_until=fin) then
    raise exception 'La rétractation doit conserver un seul dossier en attente et les droits en cours';
  end if;

  -- Lot 5. Journal réservé aux administrateurs et import atomique par référence.
  lot := jsonb_build_array(jsonb_build_object('kind','expense','reference',suffixe,
    'details',jsonb_build_object('day',current_date,'amount',250)));
  begin
    perform profit_private.write_records(editeur,'test',lot);
    raise exception 'Journal modifiable par un éditeur';
  exception when insufficient_privilege then null;
  end;
  if profit_private.write_records(responsable,'test',lot) is distinct from 1 then
    raise exception 'Import initial incorrect';
  end if;
  if profit_private.write_records(responsable,'test',lot) is distinct from 0 then
    raise exception 'Import dupliqué';
  end if;
  begin
    perform profit_private.write_records(responsable,'test',jsonb_set(lot,'{0,details,amount}','251'));
    raise exception 'Modification silencieuse d’une dépense existante';
  exception when unique_violation then null;
  end;
  if not exists(select from profit_private.read_records(responsable,'test')
                where title=suffixe and kind='expense' and details->>'amount'='250')
     or exists(select from profit_private.read_records(responsable,'live') where title=suffixe)
     or not exists(select from profit_private.participation(responsable,debut,fin)
                   where kind='registration' and account=lecture->>'owner') then
    raise exception 'Échec de lecture, de séparation des modes ou de pseudonymisation';
  end if;
end;
$finance$;
