-- Password authentication migration.
-- Run this once against an existing database created before passwordHash existed.
-- Existing accounts without a password hash can no longer log in until they are
-- given one (re-register or apply a reset flow).

ALTER TABLE public."User"
    ADD COLUMN IF NOT EXISTS "passwordHash" TEXT;

-- The app lowercases emails on register/login; normalize legacy rows so they match.
-- Fails if two accounts differ only by email case (resolve those by hand first).
UPDATE public."User"
SET email = lower(email)
WHERE email <> lower(email);

-- Demo accounts from seed_dummy_data.sql, password: Password123!
UPDATE public."User"
SET "passwordHash" = 'scrypt$00112233445566778899aabbccddeeff$c911d27275ec36c9f4b0608f60483cab696b762b352b511362f66e809e89f6fe1fb1a88871e56bba60696fd2274584dc89868408e1c0b9b3e3c3cc1d550a1734'
WHERE email IN (
    'ana.admin@example.com',
    'bruno.student@example.com',
    'carla.student@example.com'
);
