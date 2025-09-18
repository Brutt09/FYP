-- Create training samples table mirroring model inputs plus label
CREATE TABLE IF NOT EXISTS fraud_training_samples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Numeric/base fields
  transaction_amount DECIMAL(10,2) NOT NULL,
  account_balance DECIMAL(12,2),
  ip_address_flag SMALLINT,
  previous_fraudulent_activity SMALLINT,
  daily_transaction_count INTEGER,
  avg_transaction_amount_7d DECIMAL(12,2),
  failed_transaction_count_7d INTEGER,
  card_age INTEGER,
  transaction_distance DECIMAL(12,2),
  risk_score DECIMAL(6,4),
  is_weekend SMALLINT,

  -- Categorical (raw text)
  transaction_type TEXT,
  device_type TEXT,
  location_category TEXT,
  merchant_category TEXT,
  authentication_method TEXT,

  -- Target label (0 = safe, 1 = fraud)
  fraud_label SMALLINT NOT NULL CHECK (fraud_label IN (0,1))
);

CREATE INDEX IF NOT EXISTS idx_fraud_training_samples_created_at ON fraud_training_samples(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fraud_training_samples_label ON fraud_training_samples(fraud_label);

-- Add label to detections so new user data can be curated for training
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS fraud_label SMALLINT;
CREATE INDEX IF NOT EXISTS idx_fraud_detections_fraud_label ON fraud_detections(fraud_label);

-- Optional: constraints for categorical domains (comment out if too strict)
-- ALTER TABLE fraud_training_samples ADD CONSTRAINT chk_txn_type CHECK (transaction_type IN ('ATM Withdrawal','Bank Transfer','Online','POS'));
-- ALTER TABLE fraud_training_samples ADD CONSTRAINT chk_device_type CHECK (device_type IN ('Laptop','Mobile','Tablet'));
-- ALTER TABLE fraud_training_samples ADD CONSTRAINT chk_location_cat CHECK (location_category IN ('London','Mumbai','New York','Sydney','Tokyo'));
-- ALTER TABLE fraud_training_samples ADD CONSTRAINT chk_merchant_cat CHECK (merchant_category IN ('Clothing','Electronics','Groceries','Restaurants','Travel'));
-- ALTER TABLE fraud_training_samples ADD CONSTRAINT chk_auth_method CHECK (authentication_method IN ('Biometric','OTP','PIN','Password'));


