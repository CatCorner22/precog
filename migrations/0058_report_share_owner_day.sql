-- The owner's calendar day when a report link was made. The page reads its
-- live profile as of that day, as a map link does. Null on links made before
-- this column existed; those read the server's UTC day.
alter table map_shares add column if not exists owner_day text;
