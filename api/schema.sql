CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id VARCHAR(36) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) DEFAULT NULL,
  display_name VARCHAR(120) NOT NULL DEFAULT '',
  email_verified_at DATETIME DEFAULT NULL,
  lang VARCHAR(5) NOT NULL DEFAULT 'en',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_public_id (public_id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_identities (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  provider VARCHAR(20) NOT NULL,
  provider_sub VARCHAR(191) NOT NULL,
  email VARCHAR(191) DEFAULT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_provider_sub (provider, provider_sub),
  KEY idx_identities_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  device_label VARCHAR(120) NOT NULL DEFAULT '',
  ip_addr VARCHAR(45) NOT NULL DEFAULT '',
  expires_at DATETIME NOT NULL,
  last_used_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_token (token_hash),
  KEY idx_sessions_user_exp (user_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(191) NOT NULL,
  purpose VARCHAR(24) NOT NULL,
  code_hash CHAR(64) NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  used_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_codes_lookup (email, purpose, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  rate_key VARCHAR(191) NOT NULL,
  hits INT UNSIGNED NOT NULL DEFAULT 1,
  window_start INT UNSIGNED NOT NULL,
  PRIMARY KEY (rate_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS entitlements (
  user_id BIGINT UNSIGNED NOT NULL,
  plan_tier VARCHAR(32) NOT NULL DEFAULT 'free',
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  source VARCHAR(24) NOT NULL DEFAULT 'system',
  expires_at DATETIME DEFAULT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_tasks (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  due_date VARCHAR(10) DEFAULT NULL,
  done TINYINT(1) NOT NULL DEFAULT 0,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_tasks_sync (user_id, updated_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_plans (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  plan_date VARCHAR(10) DEFAULT NULL,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_plans_sync (user_id, updated_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_custom_lib (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  category VARCHAR(32) DEFAULT NULL,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_lib_sync (user_id, updated_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_kv (
  user_id BIGINT UNSIGNED NOT NULL,
  k VARCHAR(64) NOT NULL,
  v MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS groups_org (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id VARCHAR(36) NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  invite_code VARCHAR(24) NOT NULL,
  plan_tier VARCHAR(32) NOT NULL DEFAULT 'free',
  created_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_groups_public (public_id),
  UNIQUE KEY uq_groups_invite (invite_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS group_members (
  group_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'member',
  joined_at DATETIME NOT NULL,
  PRIMARY KEY (group_id, user_id),
  KEY idx_gm_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_workout_routines (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  category VARCHAR(16) DEFAULT NULL,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_routines_sync (user_id, updated_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_workout_logs (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  log_date VARCHAR(10) DEFAULT NULL,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_wlogs_sync (user_id, updated_ms),
  KEY idx_wlogs_date (user_id, log_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_meal_entries (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  log_date VARCHAR(10) DEFAULT NULL,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_meals_sync (user_id, updated_ms),
  KEY idx_meals_date (user_id, log_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_water_logs (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  log_date VARCHAR(10) DEFAULT NULL,
  water_ml INT UNSIGNED NOT NULL DEFAULT 0,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_water_sync (user_id, updated_ms),
  KEY idx_water_date (user_id, log_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_custom_foods (
  user_id BIGINT UNSIGNED NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  payload MEDIUMTEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  deleted_at DATETIME DEFAULT NULL,
  PRIMARY KEY (user_id, item_id),
  KEY idx_foods_sync (user_id, updated_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

