-- =============================================================
-- LOCAL DATABASES ONLY. Never run this on a hosted database.
-- It gives the test account a password that is public in this repository,
-- so the Test login button works in local development.
-- For previews, set a private password instead: see README, "Test login".
-- =============================================================

UPDATE auth.users
SET encrypted_password = extensions.crypt('budgify-local-test', extensions.gen_salt('bf')),
    updated_at = now()
WHERE id = 'a1b2c3d4-1234-5678-abcd-000000000001'
  AND email = 'test@budgify.ca';
