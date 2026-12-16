import type { PoolClient } from "pg";
import { transaction, live } from "./db";

// Reconciliation never claims, publishes, cancels or retries a delivery.
export async function reconcileMake() {
  return transaction(async (db) => {
    const missed = await db.query(`
      with missed as (
        select d.id,a.id attempt,s.day
        from studio.paco_attempts a
        join studio.paco_deliveries d on d.id=a.delivery_id
        join studio.paco_slots s on s.id=d.slot_id
        where d.state='claimed' and a.received_at is null and a.expires_at<=clock_timestamp()
          and (d.rearmed_at is null or a.created_at>=d.rearmed_at)
        for update of d,a skip locked
      ), alerts as (
        update studio.paco_deliveries d
          set state='unknown',error='receipt_expired',updated_at=clock_timestamp()
          from missed m where d.id=m.id returning d.id,m.day
      )
      insert into studio.paco_events(kind,delivery_id,detail)
      select 'receipt_expired',id,day::text from alerts`);
    if (live()) await checkMakeDays(db, new Date());
    return missed.rowCount;
  }, "worker");
}

// Check days missed since the latest activation, including gaps during a
// worker outage. A preflight is never considered a live run.
export async function checkMakeDays(db: PoolClient, now: Date) {
  await db.query("select pg_advisory_xact_lock(9240027,18)");
  await db.query(
    `
    with local_clock as (
      select $1::timestamptz at time zone 'Europe/Paris' as stamp
    ), expected as (
      select c.stamp::date - n as day
        from local_clock c,generate_series(0,30) n,studio.paco_settings m
       where m.singleton and m.enabled and not m.paused
         and (c.stamp::date-n + time '18:30')<=c.stamp
         and (c.stamp::date-n + time '18:00') >= (m.updated_at at time zone 'Europe/Paris')
    )
    insert into studio.paco_events(kind,detail)
    select 'make_missing',day::text from expected e
     where not exists(
       select from studio.paco_runs r where r.day=e.day and
         (r.created_at at time zone 'Europe/Paris')::date=e.day and
         (r.created_at at time zone 'Europe/Paris')::time >= time '18:00'
     ) and not exists(
       select from studio.paco_events j where j.kind='make_missing' and j.detail=e.day::text
     )`,
    [now],
  );
}
