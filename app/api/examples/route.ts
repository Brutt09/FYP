import { NextResponse } from "next/server";
import fs from "node:fs/promises";

type CsvExample = {
	label: string;
	amount: string;
	accountBalance: string;
	ipAddressFlag: string;
	previousFraud: string;
	dailyTxCount: string;
	avgAmount7d: string;
	failedTx7d: string;
	cardAge: string;
	txDistance: string;
	riskScore: string;
	isWeekend: string;
	transactionType: string;
	deviceType: string;
	locationCat: string;
	merchantCategory: string;
	authMethod: string;
	fraudLabel: number;
};

export async function GET() {
	try {
		const csvPath = `${process.cwd()}/backend/extra_50rows_clean.csv`;
		const raw = await fs.readFile(csvPath, "utf8");
		const lines = raw.trim().split(/\r?\n/);
		if (lines.length < 2)
			return NextResponse.json([], { status: 200 });

		const header = lines[0].split(",");
		const rows = lines.slice(1);

		// Find column indices by header names
		const getColIndex = (name: string) => {
			const idx = header.findIndex((h) => h.trim() === name);
			return idx >= 0 ? idx : -1;
		};

		const getBoolIndex = (
			cols: string[],
			names: string[],
			startIndex: number
		) => {
			for (let i = 0; i < names.length; i++) {
				const v = cols[startIndex + i];
				if (v === "TRUE" || v === "true" || v === "1") return i;
			}
			return -1;
		};

		const examples: CsvExample[] = [];

		for (const [rowIndex, line] of rows.entries()) {
			if (!line.trim()) continue;
			const cols = line.split(",");

			// Get values by header name (not fixed positions)
			const amount = cols[getColIndex("Transaction_Amount")] || "0";
			const accountBalance =
				cols[getColIndex("Account_Balance")] || "0";
			const ipAddressFlag =
				cols[getColIndex("IP_Address_Flag")] || "0";
			const previousFraud =
				cols[getColIndex("Previous_Fraudulent_Activity")] || "0";
			const dailyTxCount =
				cols[getColIndex("Daily_Transaction_Count")] || "0";
			const avgAmount7d =
				cols[getColIndex("Avg_Transaction_Amount_7d")] || "0";
			const failedTx7d =
				cols[getColIndex("Failed_Transaction_Count_7d")] || "0";
			const cardAge = cols[getColIndex("Card_Age")] || "0";
			const txDistance =
				cols[getColIndex("Transaction_Distance")] || "0";
			const riskScore = cols[getColIndex("Risk_Score")] || "0";
			const isWeekend = cols[getColIndex("Is_Weekend")] || "0";

			// One-hot encoding by header names
			const txTypeNames = [
				"ATM Withdrawal",
				"Bank Transfer",
				"Online",
				"POS",
			];
			const txTypeIdx = txTypeNames.findIndex((name) => {
				const colIdx = getColIndex(`Transaction_Type_${name}`);
				return (
					colIdx >= 0 &&
					(cols[colIdx] === "1" ||
						cols[colIdx] === "TRUE" ||
						cols[colIdx] === "true")
				);
			});
			const transactionType =
				txTypeIdx >= 0 ? txTypeNames[txTypeIdx] : "";

			const deviceNames = ["Laptop", "Mobile", "Tablet"];
			const deviceIdx = deviceNames.findIndex((name) => {
				const colIdx = getColIndex(`Device_Type_${name}`);
				return (
					colIdx >= 0 &&
					(cols[colIdx] === "1" ||
						cols[colIdx] === "TRUE" ||
						cols[colIdx] === "true")
				);
			});
			const deviceType = deviceIdx >= 0 ? deviceNames[deviceIdx] : "";

			const locNames = [
				"London",
				"Mumbai",
				"New York",
				"Sydney",
				"Tokyo",
			];
			const locIdx = locNames.findIndex((name) => {
				const colIdx = getColIndex(`Location_${name}`);
				return (
					colIdx >= 0 &&
					(cols[colIdx] === "1" ||
						cols[colIdx] === "TRUE" ||
						cols[colIdx] === "true")
				);
			});
			const locationCat = locIdx >= 0 ? locNames[locIdx] : "";

			const merchNames = [
				"Clothing",
				"Electronics",
				"Groceries",
				"Restaurants",
				"Travel",
			];
			const merchIdx = merchNames.findIndex((name) => {
				const colIdx = getColIndex(`Merchant_Category_${name}`);
				return (
					colIdx >= 0 &&
					(cols[colIdx] === "1" ||
						cols[colIdx] === "TRUE" ||
						cols[colIdx] === "true")
				);
			});
			const merchantCategory =
				merchIdx >= 0 ? merchNames[merchIdx] : "";

			const authNames = ["Biometric", "OTP", "PIN", "Password"];
			const authIdx = authNames.findIndex((name) => {
				const colIdx = getColIndex(`Authentication_Method_${name}`);
				return (
					colIdx >= 0 &&
					(cols[colIdx] === "1" ||
						cols[colIdx] === "TRUE" ||
						cols[colIdx] === "true")
				);
			});
			const authMethod = authIdx >= 0 ? authNames[authIdx] : "";

			const fraudLabel =
				Number(cols[getColIndex("Fraud_Label")] || 0) || 0;

			examples.push({
				label: `CSV Row ${rowIndex + 1} (Fraud_Label ${fraudLabel})`,
				amount,
				accountBalance,
				ipAddressFlag,
				previousFraud,
				dailyTxCount,
				avgAmount7d,
				failedTx7d,
				cardAge,
				txDistance,
				riskScore,
				isWeekend,
				transactionType,
				deviceType,
				locationCat,
				merchantCategory,
				authMethod,
				fraudLabel,
			});
		}

		return NextResponse.json(examples, { status: 200 });
	} catch (e: any) {
		return NextResponse.json(
			{ error: e?.message || "Failed to read CSV" },
			{ status: 500 }
		);
	}
}
