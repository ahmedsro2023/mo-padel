-- Mo Padel: custom WhatsApp messages (per tournament + organizer templates).
-- Paste all of this in Supabase > SQL Editor and press Run. Run it once.
BEGIN;
alter table tournaments add column if not exists share_message text;
alter table organizers add column if not exists message_templates jsonb;
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('ad3748964669e86703e2a235d6b62e17926858e4ae58c1c1db9eef1331800c0b', 1796407160300);
COMMIT;
