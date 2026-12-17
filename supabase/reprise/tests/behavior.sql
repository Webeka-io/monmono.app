-- Base de test jetable uniquement, dans la transaction annulée par le lanceur.
-- Les deux moteurs utilisent une horloge fictive. Aucun fournisseur externe.
do $behavior$
declare
  existing_id constant uuid := gen_random_uuid();
  signup_id constant uuid := gen_random_uuid();
  pilot_id constant uuid := gen_random_uuid();
  launch constant timestamptz := '2027-03-26 14:00:00+00';
  signup_at constant timestamptz := launch + interval '24 hours';
  confirmed_at constant timestamptz := signup_at + interval '48 hours';
  params constant jsonb := jsonb_build_object(
    'action', 'period', 'mode', 'test', 'pilot', true, 'trialStart', launch
  );
  free_args constant jsonb := '{
    "budget":{"monthly":1000000,"base":0,"perSecond":1},
    "credit":{"plan":"free","limit":120}
  }';
  pilot_args constant jsonb := free_args || '{"credit":{"plan":"pilot","limit":1200}}'::jsonb;
  learner uuid;
  starts_at timestamptz;
  eligible_at timestamptz;
  ends_at timestamptz;
  stamp timestamptz;
  args jsonb;
  reply jsonb;
  call_id uuid;
begin
  insert into auth.users(id, created_at, email, email_confirmed_at, is_anonymous)
  values
    (existing_id, launch - interval '30 days', existing_id::text || '@example.invalid', launch - interval '29 days', false),
    (signup_id, signup_at, signup_id::text || '@example.invalid', confirmed_at, false),
    (pilot_id, launch, pilot_id::text || '@example.invalid', launch, false);

  -- Le passage à l’heure d’été ne raccourcit pas les 168 heures. La confirmation
  -- tardive autorise l’accès sans déplacer le début ni renouveler l’essai.
  foreach learner in array array[existing_id, signup_id] loop
    starts_at := case when learner = existing_id then launch else signup_at end;
    eligible_at := case when learner = existing_id then launch else confirmed_at end;
    ends_at := starts_at + interval '168 hours';

    reply := billing_private.quota_engine(learner, params, eligible_at - interval '1 second');
    if reply->>'tier' is distinct from 'free' then
      raise exception 'Découverte accessible avant le lancement ou la confirmation';
    end if;
    foreach stamp in array array[eligible_at, ends_at - interval '1 second'] loop
      reply := billing_private.quota_engine(learner, params, stamp);
      if reply->>'tier' is distinct from 'trial'
        or (reply->>'start')::timestamptz is distinct from starts_at
        or (reply->>'end')::timestamptz is distinct from ends_at then
        raise exception 'Fenêtre de découverte incorrecte (compte antérieur au lancement = %)', learner = existing_id;
      end if;
    end loop;

    -- Une réservation locale de texte suffit pour tester la formule et le rejeu.
    -- Elle est libérée sans solliciter de modèle ni appeler paco_text_grant.
    args := params || jsonb_build_object(
      'action', 'reserve', 'plan', 'premium', 'resource', 'chat',
      'rules', '{"perMinute":5,"chat":{"day":3,"month":30}}'::jsonb,
      'requestId', gen_random_uuid(), 'fingerprint', repeat('a',64)
    );
    reply := billing_private.quota_engine(learner, args, eligible_at);
    if reply->>'tier' is distinct from 'trial' or reply->>'id' is null then
      raise exception 'Quota texte de découverte indisponible';
    end if;
    if public.finish_quota_v2((reply->>'id')::uuid, false, 0, 0) is not true then
      raise exception 'Réservation de texte non libérée';
    end if;
    reply := billing_private.quota_engine(learner, args, eligible_at);
    if reply->>'error' is distinct from 'duplicate' then
      raise exception 'Réservation de texte rejouable';
    end if;
    reply := billing_private.quota_engine(learner, params, ends_at);
    if reply->>'tier' is distinct from 'free' or
       exists (select from public.entitlements where user_id = learner) then
      raise exception 'Fin de découverte incorrecte ou création d’un droit payant';
    end if;
  end loop;

  -- Le simulateur consomme le crédit gratuit pendant la découverte.
  stamp := confirmed_at + interval '24 hours';
  perform paco_voice.run(signup_id, 'consent', free_args || '{"request":{"enabled":true}}'::jsonb, stamp, true);
  args := free_args || jsonb_build_object('request', jsonb_build_object('key', gen_random_uuid()));
  reply := paco_voice.run(signup_id, 'reserve', args || '{"credit":{"plan":"free","limit":121}}'::jsonb, stamp, true);
  if reply->>'error' is distinct from 'forbidden' then
    raise exception 'Le plafond gratuit autorise plus de 120 secondes';
  end if;
  reply := paco_voice.run(signup_id, 'reserve', args, stamp, true);
  call_id := (reply#>>'{session,id}')::uuid;
  if call_id is null or (reply#>>'{session,seconds}')::int is distinct from 120 then
    raise exception 'Crédit gratuit initial incorrect';
  end if;
  args := free_args || jsonb_build_object('request', jsonb_build_object('id', call_id));
  reply := paco_voice.run(signup_id, 'connect', args, stamp, true);
  if (reply#>>'{session,connected}')::boolean is not true then
    raise exception 'Connexion simulée impossible';
  end if;
  for i in 1..7 loop
    reply := paco_voice.run(signup_id, 'heartbeat', args, stamp + i * interval '15 seconds', true);
    if reply ? 'error' then raise exception 'Appel simulé interrompu'; end if;
  end loop;
  reply := paco_voice.run(signup_id, 'finish', args, stamp + interval '120 seconds', true);
  if (reply->>'remaining')::int is distinct from 0 or (reply->>'used')::int is distinct from 120 then
    raise exception 'Le simulateur doit décompter exactement 120 secondes';
  end if;

  -- Le crédit pilote se renouvelle à minuit à Paris, indépendamment de la découverte.
  insert into public.entitlements(user_id, pilot) values (pilot_id, true);
  stamp := '2027-03-31 21:59:30+00';
  reply := billing_private.quota_engine(pilot_id, params, stamp);
  if reply->>'tier' is distinct from 'pilot' or
     (reply->>'end')::timestamptz is distinct from timestamptz '2027-03-31 22:00:00+00' then
    raise exception 'Échéance du mois pilote incorrecte';
  end if;
  perform paco_voice.run(pilot_id, 'consent', pilot_args || '{"request":{"enabled":true}}'::jsonb, stamp, true);
  args := pilot_args || jsonb_build_object('request', jsonb_build_object('key', gen_random_uuid()));
  reply := paco_voice.run(pilot_id, 'reserve', args, stamp, true);
  call_id := (reply#>>'{session,id}')::uuid;
  if call_id is null or (reply#>>'{session,seconds}')::int is distinct from 30 then
    raise exception 'La réservation pilote doit s’arrêter à minuit à Paris';
  end if;
  args := pilot_args || jsonb_build_object('request', jsonb_build_object('id', call_id));
  perform paco_voice.run(pilot_id, 'connect', args, stamp, true);
  reply := paco_voice.run(pilot_id, 'finish', args, stamp + interval '10 seconds', true);
  if (reply->>'remaining')::int is distinct from 1190 then
    raise exception 'Décompte pilote incorrect';
  end if;
  reply := paco_voice.run(pilot_id, 'read', pilot_args, stamp + interval '30 seconds', true);
  if (reply->>'remaining')::int is distinct from 1200 then
    raise exception 'Crédit pilote non renouvelé au mois suivant';
  end if;

  -- Après expiration de l’essai et changement de mois, aucune seconde gratuite ne revient.
  args := free_args || jsonb_build_object('request', jsonb_build_object('key', gen_random_uuid()));
  reply := paco_voice.run(signup_id, 'reserve', args, signup_at + interval '168 hours', true);
  if reply->>'error' is distinct from 'quota' or (reply->>'remaining')::int is distinct from 0
    or not exists (select from paco_voice.credits where student = signup_id and tier = 'free'
                   and since is null and until_at is null and used = 120) then
    raise exception 'Crédit gratuit renouvelé à tort';
  end if;
end;
$behavior$;
