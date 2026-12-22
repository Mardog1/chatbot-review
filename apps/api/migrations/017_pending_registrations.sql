-- Бүртгүүлэх оролдлого бүр өөрийн нууц үг, нэртэй (decision 0025). token_hash: тэр browser-ийн `reg` cookie.
-- Email баталгаажихад зөвхөн код оруулж буй browser-ийн оролдлогын нууц үг хэрэгжинэ.
CREATE TABLE auth.pending_registrations (
  token_hash    text PRIMARY KEY,
  account_id    uuid NOT NULL REFERENCES auth.accounts(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  display_name  text NOT NULL,
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pending_registrations_account_idx ON auth.pending_registrations (account_id);
