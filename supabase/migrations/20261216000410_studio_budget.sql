-- Le journal inclut aussi les générations manuelles de Studio, jamais celles du coach.
grant insert,update(actual,details,settled_at) on studio.paco_costs to paco_admin;
alter table studio.paco_costs
 add column label text not null default '',
 add column characters integer not null default 0 check(characters >= 0),
 add column estimate_usd numeric not null default 0 check(estimate_usd>=0);
grant update(estimate_usd) on studio.paco_costs to paco_admin,paco_worker;
create index studio_cost_label on studio.paco_costs(label);
