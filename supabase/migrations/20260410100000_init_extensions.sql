-- MVP: ingen bokföring.
-- Migration A: Aktivera nödvändiga PostgreSQL-extensions
-- Körs alltid före schemaskapande (migration B).

-- pgcrypto: ger gen_random_uuid() för UUID-generering
create extension if not exists pgcrypto with schema extensions;

-- citext: case-insensitiv text (används för e-postadresser)
create extension if not exists citext with schema extensions;

-- pg_stat_statements: prestandaövervakning (valfri men rekommenderad)
create extension if not exists pg_stat_statements;
