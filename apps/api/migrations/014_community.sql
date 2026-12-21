-- Community: газрын талаарх нээлттэй ярилцлага (decision 0021). Review (од, нэг хүн нэг газар)-ээс тусдаа.
-- 013 нь PR #4-ийн migration.
CREATE SCHEMA IF NOT EXISTS community;

CREATE TABLE community.posts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id    uuid NOT NULL,
  place_id      uuid,                      -- places.places.id (schema хооронд FK тавихгүй)
  good          text NOT NULL DEFAULT '' CHECK (char_length(good) <= 2000), -- юу нь болж байсан
  bad           text NOT NULL DEFAULT '' CHECK (char_length(bad) <= 2000),  -- юу нь болохгүй байсан
  body          text NOT NULL DEFAULT '' CHECK (char_length(body) <= 2000), -- асуулт, чөлөөт яриа
  anonymous     boolean NOT NULL DEFAULT false,
  author_name   text,                      -- нэртэй үед нэрийн хуулбар, нэргүй үед NULL
  score         integer NOT NULL DEFAULT 0,
  comment_count integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (good <> '' OR bad <> '' OR body <> ''),
  CHECK (place_id IS NOT NULL OR (good = '' AND bad = ''))
);
CREATE INDEX posts_created_idx ON community.posts (created_at DESC, id DESC);
CREATE INDEX posts_place_idx ON community.posts (place_id, created_at DESC);
CREATE INDEX posts_account_idx ON community.posts (account_id, created_at DESC);

CREATE TABLE community.comments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id     uuid NOT NULL REFERENCES community.posts(id) ON DELETE CASCADE,
  parent_id   uuid REFERENCES community.comments(id) ON DELETE CASCADE,
  account_id  uuid NOT NULL,
  body        text NOT NULL CHECK (char_length(body) <= 1000),
  anonymous   boolean NOT NULL DEFAULT false,
  author_name text,
  score       integer NOT NULL DEFAULT 0,
  deleted     boolean NOT NULL DEFAULT false, -- хариултай сэтгэгдлийг устгахад текст, нэрийг арилгаад мөрийг үлдээнэ
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comments_post_idx ON community.comments (post_id, created_at);
CREATE INDEX comments_parent_idx ON community.comments (parent_id);
CREATE INDEX comments_account_idx ON community.comments (account_id, created_at DESC);

CREATE TABLE community.post_votes (
  target_id  uuid NOT NULL REFERENCES community.posts(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  value      smallint NOT NULL CHECK (value IN (-1, 1)),
  PRIMARY KEY (target_id, account_id)
);
CREATE TABLE community.comment_votes (
  target_id  uuid NOT NULL REFERENCES community.comments(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  value      smallint NOT NULL CHECK (value IN (-1, 1)),
  PRIMARY KEY (target_id, account_id)
);

-- Нийтийн хуудсанд бичвэр хадгалах, харуулах зөвшөөрөл: анх бичихдээ нэг удаа.
CREATE TABLE community.consents (
  account_id uuid PRIMARY KEY,
  version    text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now()
);
