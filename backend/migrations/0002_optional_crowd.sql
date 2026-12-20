-- Preserve historic ratings. New visits can omit them.
ALTER TABLE observations ALTER COLUMN crowd_level DROP NOT NULL;
