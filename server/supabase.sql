create table if not exists public.product_catalog (
  slug text primary key,
  name text not null,
  description text not null default '',
  karat integer not null check (karat in (9, 10, 14, 18, 22, 24)),
  category text not null,
  weight_grams double precision not null default 0,
  price_cents integer not null default 0,
  image_url text not null default '',
  stock integer not null default 0,
  featured boolean not null default false,
  active boolean not null default false,
  deleted boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.product_catalog enable row level security;
