-- Create fraud detection results table
CREATE TABLE IF NOT EXISTS fraud_detections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_amount DECIMAL(10,2) NOT NULL,
  merchant_name TEXT NOT NULL,
  card_type TEXT NOT NULL,
  location TEXT NOT NULL,
  transaction_time TIMESTAMP WITH TIME ZONE NOT NULL,
  prediction_result TEXT NOT NULL CHECK (prediction_result IN ('fraud', 'safe')),
  confidence_score DECIMAL(5,4) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_fraud_detections_created_at ON fraud_detections(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fraud_detections_result ON fraud_detections(prediction_result);

-- Extend schema to store model inputs and debug (idempotent)
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS account_balance DECIMAL(12,2);
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS ip_address_flag SMALLINT;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS previous_fraudulent_activity SMALLINT;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS daily_transaction_count INTEGER;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS avg_transaction_amount_7d DECIMAL(12,2);
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS failed_transaction_count_7d INTEGER;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS card_age INTEGER;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS transaction_distance DECIMAL(12,2);
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS risk_score DECIMAL(6,4);
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS is_weekend SMALLINT;

ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS transaction_type TEXT;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS device_type TEXT;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS location_category TEXT;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS merchant_category TEXT;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS authentication_method TEXT;

ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS features_json JSONB;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS model_action SMALLINT;
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS probabilities DOUBLE PRECISION[];
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS q_values DOUBLE PRECISION[];
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS scaled_indices SMALLINT[];
ALTER TABLE fraud_detections ADD COLUMN IF NOT EXISTS model_version TEXT;

-- Events stream table for analytics page
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at DESC);
