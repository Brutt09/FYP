-- One-hot table schema matching train_smote_balanced_clean.csv headers
-- 32 feature columns + label

-- Replace any previous definition to ensure exact column names
DROP TABLE IF EXISTS fraud_training_samples CASCADE;

CREATE TABLE IF NOT EXISTS fraud_training_samples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  "Transaction_Amount" DECIMAL(12,2) NOT NULL,
  "Account_Balance" DECIMAL(14,2) NOT NULL,
  "IP_Address_Flag" SMALLINT NOT NULL,
  "Previous_Fraudulent_Activity" SMALLINT NOT NULL,
  "Daily_Transaction_Count" INTEGER NOT NULL,
  "Avg_Transaction_Amount_7d" DECIMAL(12,2) NOT NULL,
  "Failed_Transaction_Count_7d" INTEGER NOT NULL,
  "Card_Age" INTEGER NOT NULL,
  "Transaction_Distance" DECIMAL(12,2) NOT NULL,
  "Risk_Score" DECIMAL(6,4) NOT NULL,
  "Is_Weekend" SMALLINT NOT NULL,

  "Transaction_Type_ATM Withdrawal" SMALLINT NOT NULL,
  "Transaction_Type_Bank Transfer" SMALLINT NOT NULL,
  "Transaction_Type_Online" SMALLINT NOT NULL,
  "Transaction_Type_POS" SMALLINT NOT NULL,

  "Device_Type_Laptop" SMALLINT NOT NULL,
  "Device_Type_Mobile" SMALLINT NOT NULL,
  "Device_Type_Tablet" SMALLINT NOT NULL,

  "Location_London" SMALLINT NOT NULL,
  "Location_Mumbai" SMALLINT NOT NULL,
  "Location_New York" SMALLINT NOT NULL,
  "Location_Sydney" SMALLINT NOT NULL,
  "Location_Tokyo" SMALLINT NOT NULL,

  "Merchant_Category_Clothing" SMALLINT NOT NULL,
  "Merchant_Category_Electronics" SMALLINT NOT NULL,
  "Merchant_Category_Groceries" SMALLINT NOT NULL,
  "Merchant_Category_Restaurants" SMALLINT NOT NULL,
  "Merchant_Category_Travel" SMALLINT NOT NULL,

  "Authentication_Method_Biometric" SMALLINT NOT NULL,
  "Authentication_Method_OTP" SMALLINT NOT NULL,
  "Authentication_Method_PIN" SMALLINT NOT NULL,
  "Authentication_Method_Password" SMALLINT NOT NULL,

  "Fraud_Label" SMALLINT NOT NULL CHECK ("Fraud_Label" IN (0,1))
);

CREATE INDEX IF NOT EXISTS idx_fraud_training_samples_created_at ON fraud_training_samples(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fraud_training_samples_label ON fraud_training_samples("Fraud_Label");


