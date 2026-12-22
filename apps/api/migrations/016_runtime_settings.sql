-- Ажиллаж байх үед өөрчлөх тохиргоо (docs/configuration.md, decision 0024). Нууц утга хадгалахгүй.
CREATE SCHEMA IF NOT EXISTS config;

CREATE TABLE config.settings (
  service    text NOT NULL,
  key        text NOT NULL,
  value      text NOT NULL,
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (service, key)
);

-- Хэн, хэзээ, юуг юу болгосон. new_value NULL: анхдагч утга руу буцаасан.
CREATE TABLE config.settings_history (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  service    text NOT NULL,
  key        text NOT NULL,
  old_value  text,
  new_value  text,
  changed_by text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);
