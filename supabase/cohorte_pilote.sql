-- Requête réservée à l'exploitant. Aucune vue ou RPC exposée.
-- Cohorte des pilotes encore inscrits, entrés entre J-60 et J-30.
-- Les 30 premiers jours sont observés intégralement, sans fenêtre tronquée.
with limites as (
  select now() - interval '60 days' as debut, now() - interval '30 days' as fin
), pilotes as (
  select e.user_id, e.pilot_since
  from public.entitlements e
  cross join limites l
  join public.profiles p on p.user_id = e.user_id
  where current_user in ('postgres','supabase_admin')
    and e.pilot and e.pilot_since >= l.debut and e.pilot_since < l.fin
    and p.data #> '{profile,analytics}' = 'true'::jsonb
), reponses as (
  -- La mesure est facultative à chaque réponse. On exclut les oraux en cours
  -- et les autoévaluations de gestes. Les UUID d'essai sont uniques.
  select a.user_id, a.id, a.assisted, a.correct, q.recommended, q.review_of
    from pilotes p
    join public.practice_quality q on q.user_id = p.user_id
    join public.practice_attempts a on a.user_id = q.user_id and a.id = q.id
    left join public.practice_sessions s on s.user_id = a.user_id and s.id = a.session_id
   where a.created_at >= p.pilot_since
     and a.created_at < p.pilot_since + interval '30 days'
     and (a.kind <> 'oral' or s.complete)
), qualite as (
  select count(*) as total,
         count(*) filter (where not assisted) as sans_aide,
         count(*) filter (where not correct) as erreurs,
         count(*) filter (where not correct and exists (
           select 1 from reponses suite where suite.user_id = r.user_id and suite.review_of = r.id
         )) as revues
    from reponses r
), observations as (
  select p.user_id,
         count(*) filter (where e.event = 'onboarding') > 0 as accueil,
         count(distinct e.ref) filter (where e.event = 'debrief') as lecons,
         (count(*) filter (where e.event = 'recommended') > 0 or exists (
           select 1 from reponses r where r.user_id = p.user_id and r.recommended
         )) as exercice,
         count(*) filter (where e.event = 'preparation') > 0 as preparation
    from pilotes p
    left join public.product_events e on e.user_id = p.user_id
     and e.created_at >= p.pilot_since
     and e.created_at < p.pilot_since + interval '30 days'
   group by p.user_id
), bilan as (
  select count(*) as pilotes,
         count(*) filter (where accueil) as accueil,
         count(*) filter (where lecons >= 1) as premier,
         count(*) filter (where exercice) as exercice,
         count(*) filter (where preparation) as preparation,
         count(*) filter (where lecons >= 2) as deuxieme,
         count(*) filter (where lecons = 1) as suite_inconnue
  from observations
)
select l.debut as debut_cohorte, l.fin as fin_cohorte_exclue,
       30 as jours_observes, v.indicateur, v.numerateur, v.denominateur
  from limites l cross join bilan b cross join qualite q cross join lateral (values
   ('Accueil terminé', b.accueil, b.pilotes),
   ('Premier débrief confirmé', b.premier, b.pilotes),
   ('Exercice recommandé terminé', b.exercice, b.pilotes),
   ('Prochaine leçon préparée', b.preparation, b.pilotes),
   ('Deuxième leçon confirmée', b.deuxieme, b.premier),
   ('Sans deuxième leçon connue', b.suite_inconnue, b.premier),
   ('Erreurs V2 revues', q.revues, q.erreurs),
   ('Réponses V2 sans aide', q.sans_aide, q.total)
  ) as v(indicateur, numerateur, denominateur);
