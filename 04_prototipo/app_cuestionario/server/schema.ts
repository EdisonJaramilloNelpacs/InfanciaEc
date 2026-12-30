/** Safe to run more than once. */
export const SCHEMA = `
create table if not exists surveys (
  id                     uuid primary key,
  code                   text not null,
  surveyor               text,
  questionnaire_version  text not null,
  answers                jsonb not null,
  consent_at             timestamptz not null,
  finished_at            timestamptz not null,
  received_at            timestamptz not null default now()
);

-- Not filled for now: surveyors have no sign-in yet. Databases created before that required it.
alter table surveys alter column surveyor drop not null;

-- People who agreed. A "no" is never stored; the column stays from an earlier version. Same id as the survey, if there is one.
create table if not exists consents (
  id           uuid primary key,
  code         text not null,
  accepted     boolean not null,
  answered_at  timestamptz not null,
  received_at  timestamptz not null default now()
);
-- Surveys stored before this table existed: a finished survey means the person agreed.
insert into consents (id, code, accepted, answered_at, received_at)
select id, code, true, consent_at, received_at from surveys
on conflict (id) do nothing;

-- Role and time only: no address or device of who tried.
create table if not exists access_attempts (
  role  text not null,
  at    timestamptz not null default now()
);
`
