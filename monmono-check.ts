import { transaction, closeStudioPools } from './lib/studio/db'
import { connectionIssue } from './lib/studio/connection-check'
import { gatewayScope } from './lib/ai/gateway'
import { authConfig } from './app/auth/config'
import { manifestHash, pacoVoiceId } from './lib/studio/kit'

async function verify() {
  const config=authConfig()
  const local=config?.SUPABASE_ENV==='local' && !process.env.VERCEL && config.NEXT_PUBLIC_SUPABASE_URL==='http://127.0.0.1:54321'
  if (!local && (config?.SUPABASE_ENV!=='production' || process.env.VERCEL_ENV!=='production' || config.APP_URL!=='https://www.monmono.app' || config.NEXT_PUBLIC_SUPABASE_URL!=='https://rnlcflixvukjyrkcpqof.supabase.co')) throw Error('SCOPE')
  if (!local && (process.env.BILLING_SALES_ENABLED!=="false" ||
        !["20261216","20261217130000"].includes(process.env.MONMONO_BILLING_SCHEMA??"") ||
        process.env.BILLING_LIVE_AUTHORIZED==="true" ||
        (process.env.PACO_PUBLISH_ENABLED==="true" && process.env.PACO_MAKE_PAIRING!=="enabled") ||
        (process.env.PACO_AI_MODE!=="off" && (process.env.PACO_AI_MODE!=="gateway" || !gatewayScope())) ||
        !Number.isFinite(Date.parse(process.env.PACO_TRIAL_START || "")))) throw Error('SCOPE')
  if (!local && process.env.PACO_MAKE_PAIRING==="enabled") {
    const reviewer=process.env.PACO_REVIEWER_SHA256 ?? ""
    if (!/^[0-9a-f]{64}$/.test(reviewer) || process.env.PACO_MAKE_KEY!==undefined ||
        !process.env.PACO_MAKE_DATABASE_URL || process.env.PACO_TIKTOK_ENABLED==="true") throw Error("SCOPE")
    const ready = await transaction(async db => {
      await db.query("set transaction read only")
      const {rows} = await db.query(`
        select exists(select from studio.paco_make_pairing where created_by=m.user_id) as paired,
          exists(select from studio.paco_approvals a join studio.paco_assets v on v.id=a.asset_id
            join studio.paco_attestations t on t.review_id=a.review_id
            join studio.paco_slots s on s.approval_id=a.id and not s.paused
            where a.user_id=m.user_id and a.revoked_at is null and a.sha256=v.sha256
              and v.verified and not v.test_only and v.technical->>'voiceId'=$2 and v.technical->>'kit'=$3
              and t.sources and t.rights and t.youtube) as approved,
          (select checks @> '{"auth":true,"accounts":true,"schema":true,"storage":true,"schedule":true,"day_matches":true,"write_performed":false}'
             and created_at>now()-interval '7 days' from studio.paco_checks order by created_at desc limit 1) as checked
        from studio.studio_members m where role='admin' and encode(sha256(convert_to(user_id::text,'UTF8')),'hex')=$1`,
        [reviewer,pacoVoiceId,manifestHash])
      return rows[0]
    })
    if (!ready || (process.env.PACO_PUBLISH_ENABLED==="true" &&
        !(ready.paired && ready.approved && ready.checked))) throw Error("SCOPE")
  }
  const tables=["billing_private.checkouts", "billing_private.limits", "billing_private.periods", "marketing_private.choices", "marketing_private.contexts", "marketing_private.queue", "marketing_private.seen", "marketing_private.totals", "paco_push.deliveries", "paco_push.devices", "paco_push.goals", "paco_push.health", "paco_push.preferences", "paco_push.processed", "paco_push.rates", "paco_voice.alerts", "paco_voice.audit", "paco_voice.calls", "paco_voice.consents", "paco_voice.control", "paco_voice.credits", "paco_voice.days", "public.billing_failures", "public.billing_requests", "public.conversations", "public.entitlements", "public.exercise_attempts", "public.messages", "public.practice_attempts", "public.practice_oral_locks", "public.practice_preferences", "public.practice_quality", "public.practice_reminders", "public.practice_requests", "public.practice_sessions", "public.product_events", "public.profiles", "public.quotas", "public.stripe_events", "studio.paco_approvals", "studio.paco_assets", "studio.paco_attempts", "studio.paco_attestations", "studio.paco_checks", "studio.paco_costs", "studio.paco_decisions", "studio.paco_deliveries", "studio.paco_episodes", "studio.paco_events", "studio.paco_heartbeats", "studio.paco_library", "studio.paco_library_decisions", "studio.paco_library_forks", "studio.paco_library_items", "studio.paco_library_previews", "studio.paco_library_reviews", "studio.paco_library_versions", "studio.paco_limits", "studio.paco_metrics", "studio.paco_previews", "studio.paco_proposals", "studio.paco_reminders", "studio.paco_render_jobs", "studio.paco_reviews", "studio.paco_runs", "studio.paco_settings", "studio.paco_slots", "studio.paco_sources", "studio.paco_versions", "studio.paco_video_progress", "studio.paco_weeks", "studio.studio_members", "studio.tiktok_account", "studio.tiktok_consents", "studio.tiktok_jobs", "studio.tiktok_oauth"]
  const sql=`select
    (select count(*)::int from pg_class c join pg_namespace n on c.relnamespace=n.oid where c.relkind='r' and c.relrowsecurity and (n.nspname||'.'||c.relname)=any($1::text[])) as tables,
    (select count(*)::int from pg_proc f join pg_namespace n on f.pronamespace=n.oid
       where n.nspname='public' and f.proname in ('write_practice','reserve_identified_quota','push_account','push_facts','voice_ledger','sync_billing_state','marketing_action')
       and has_function_privilege('service_role',f.oid,'execute') and not has_function_privilege('anon',f.oid,'execute') and not has_function_privilege('authenticated',f.oid,'execute')) as funcs,
    (select count(*)::int from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace
       where (n.nspname,c.relname,a.attname) in (('public','quotas','request_id'),('public','entitlements','stripe_mode'),('public','entitlements','paid_until'),('studio','paco_settings','preparation'),('studio','paco_costs','estimate_usd'),('studio','paco_library','mode')) and not a.attisdropped) as cols,
    (select count(*)::int from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
      where (n.nspname,c.relname,t.tgname) in (('auth','users','erase_voice'),('public','product_events','premium_opt_in'),('studio','paco_video_progress','push_video'),('public','exercise_attempts','push_exercise')) and t.tgenabled='O') as triggers,
    (select count(*)::int from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace
       where n.nspname='public' and c.relname='entitlements' and a.attname in ('billing_anchor','offer_code') and not a.attisdropped) as terms,
    (select count(distinct f.proname)::int from pg_proc f join pg_namespace n on n.oid=f.pronamespace
       where n.nspname='public' and f.proname in ('quota_v2','finish_quota_v2','invoice_book','paco_cost_action','contract_action')) as nextfunctions,
    (select count(*)::int from pg_proc f join pg_namespace n on n.oid=f.pronamespace
       where n.nspname='public' and f.proname in ('quota_v2','finish_quota_v2','paco_gateway_action')
       and has_function_privilege('service_role',f.oid,'execute') and not has_function_privilege('anon',f.oid,'execute')
       and not has_function_privilege('authenticated',f.oid,'execute')) as textchecks,
    exists(select 1 from studio.studio_members where role='admin') as admin`
  const result=await transaction(async db=>{await db.query('set transaction read only');return (await db.query(sql,[tables])).rows[0]})
  console.log('MONMONO_SCHEMA',result.tables,result.funcs,result.cols,result.triggers,result.admin?'ADMIN':'NO_ADMIN')
  if(result.tables!==76||result.funcs!==7||result.cols!==6||result.triggers!==4||(!local&&!result.admin))throw Error('MIGRATIONS')
  if(process.env.PACO_AI_MODE==="gateway" && result.textchecks!==3) throw Error('MIGRATIONS')
  console.log('MONMONO_OPTIONAL_SCHEMA',result.terms,result.nextfunctions)
  const base=config!.NEXT_PUBLIC_SUPABASE_URL
  const headers={apikey:config!.SUPABASE_SECRET_KEY}
  const probes=['entitlements?select=pilot,customer_id,subscription_id,status,current_period_end,cancel_at,cancel_at_period_end,stripe_mode,paid_from,paid_until,invoice_id','practice_sessions?select=id','billing_requests?select=id']
  for(const path of probes){
    const res=await fetch(base+'/rest/v1/'+path+'&limit=0',{headers,redirect:'error',signal:AbortSignal.timeout(6000)})
    if(res.status!==200 && res.status!==206){console.log('MONMONO_REST',res.status);throw Error('REST')}
  }
  console.log('MONMONO_SCHEMA_READY')
}
verify().catch(e=>{ console.error('MONMONO_BUILD_STOP', ['SCOPE','MIGRATIONS','REST'].includes(e?.message)?e.message:connectionIssue(e)); process.exitCode=1 }).finally(()=>closeStudioPools())
