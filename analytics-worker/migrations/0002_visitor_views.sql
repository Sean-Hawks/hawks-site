CREATE TABLE IF NOT EXISTS visitor_views (
  visitor TEXT NOT NULL,
  event_id TEXT NOT NULL,
  day TEXT NOT NULL,
  opened INTEGER NOT NULL,
  path TEXT NOT NULL,
  source TEXT NOT NULL,
  country TEXT NOT NULL,
  region TEXT NOT NULL,
  city TEXT NOT NULL,
  device TEXT NOT NULL,
  browser TEXT NOT NULL,
  os TEXT NOT NULL,
  seconds INTEGER NOT NULL,
  depth INTEGER NOT NULL,
  PRIMARY KEY (visitor, event_id)
);
CREATE INDEX IF NOT EXISTS visitor_day ON visitor_views(day);
CREATE INDEX IF NOT EXISTS visitor_history ON visitor_views(visitor, opened);
