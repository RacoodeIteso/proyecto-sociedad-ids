-- Soft delete / hide migration.
-- Content is never deleted physically: Blog rows are hidden with isVisible=false
-- and Comment rows with isHiddenByAuthor=true. Run against existing databases
-- whose schema predates these columns.

ALTER TABLE public."Blog"
    ADD COLUMN IF NOT EXISTS "isVisible" BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public."Comment"
    ADD COLUMN IF NOT EXISTS "isHiddenByAuthor" BOOLEAN NOT NULL DEFAULT FALSE;
