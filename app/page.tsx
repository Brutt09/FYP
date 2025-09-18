"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useThreshold } from "@/contexts/ThresholdContext";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
	Shield,
	AlertTriangle,
	DollarSign,
	CreditCard,
	MapPin,
	Clock,
} from "lucide-react";

interface FraudDetection {
	id: string;
	transaction_amount: number;
	merchant_name: string;
	location: string;
	card_type: string;
	transaction_time: string;
	prediction_result: string;
	confidence_score: number;
	created_at: string;
}

export default function FraudDetectionApp() {
	const { threshold } = useThreshold();
	const [transaction, setTransaction] = useState({
		amount: "",
		merchant: "",
		location: "",
		cardType: "",
	});

	// Additional fields to build full 32-dim feature vector
	const [accountBalance, setAccountBalance] = useState("");
	const [ipAddressFlag, setIpAddressFlag] = useState("0"); // 0 or 1
	const [previousFraud, setPreviousFraud] = useState("0"); // 0 or 1
	const [dailyTxCount, setDailyTxCount] = useState("");
	const [avgAmount7d, setAvgAmount7d] = useState("");
	const [failedTx7d, setFailedTx7d] = useState("");
	const [cardAge, setCardAge] = useState("");
	const [txDistance, setTxDistance] = useState("");
	const [riskScore, setRiskScore] = useState("");
	const [isWeekend, setIsWeekend] = useState("0"); // 0 or 1

	const [transactionType, setTransactionType] = useState(""); // ATM Withdrawal | Bank Transfer | Online | POS
	const [deviceType, setDeviceType] = useState(""); // Laptop | Mobile | Tablet
	const [locationCat, setLocationCat] = useState(""); // London | Mumbai | New York | Sydney | Tokyo
	const [merchantCategory, setMerchantCategory] = useState(""); // Clothing | Electronics | Groceries | Restaurants | Travel
	const [authMethod, setAuthMethod] = useState(""); // Biometric | OTP | PIN | Password
	const [fraudLabel, setFraudLabel] = useState<"0" | "1" | "">(""); // optional curated label

	// Quick example presets (match backend/hotencoded_fraud_dataset.csv semantics)
	const examplePresets = [
		{
			label:
				"Example A (Bank Transfer, Mobile, New York, Electronics, Password)",
			amount: "1.19",
			accountBalance: "75725.25",
			ipAddressFlag: "0",
			previousFraud: "0",
			dailyTxCount: "13",
			avgAmount7d: "478.76",
			failedTx7d: "4",
			cardAge: "186",
			txDistance: "2203.36",
			riskScore: "0.0959",
			isWeekend: "0",
			transactionType: "Bank Transfer",
			deviceType: "Mobile",
			locationCat: "New York",
			merchantCategory: "Electronics",
			authMethod: "Password",
		},
		{
			label: "Example B (ATM, Tablet, New York, Electronics, PIN)",
			amount: "254.32",
			accountBalance: "76807.2",
			ipAddressFlag: "0",
			previousFraud: "0",
			dailyTxCount: "8",
			avgAmount7d: "182.48",
			failedTx7d: "4",
			cardAge: "76",
			txDistance: "1311.86",
			riskScore: "0.7935",
			isWeekend: "0",
			transactionType: "ATM Withdrawal",
			deviceType: "Tablet",
			locationCat: "New York",
			merchantCategory: "Electronics",
			authMethod: "PIN",
		},
		{
			label:
				"Example C (Online, Laptop, London, Groceries, Biometric) — Fraud_Label 0",
			amount: "168.55",
			accountBalance: "33236.94",
			ipAddressFlag: "0",
			previousFraud: "0",
			dailyTxCount: "3",
			avgAmount7d: "226.85",
			failedTx7d: "2",
			cardAge: "51",
			txDistance: "1725.64",
			riskScore: "0.0504",
			isWeekend: "0",
			transactionType: "Online",
			deviceType: "Laptop",
			locationCat: "London",
			merchantCategory: "Groceries",
			authMethod: "Biometric",
		},
	];

	// Load CSV examples from server route
	const [csvExamples, setCsvExamples] = useState<
		{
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
		}[]
	>([]);

	useEffect(() => {
		fetch("/api/examples")
			.then((r) => r.json())
			.then((rows) => {
				if (Array.isArray(rows)) setCsvExamples(rows);
			})
			.catch(() => {});
	}, []);

	const applyExample = (
		ex:
			| (typeof examplePresets)[number]
			| {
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
			  }
	) => {
		setTransaction({
			amount: ex.amount,
			merchant: transaction.merchant,
			location: transaction.location,
			cardType: transaction.cardType,
		});
		setAccountBalance(ex.accountBalance);
		setIpAddressFlag(ex.ipAddressFlag);
		setPreviousFraud(ex.previousFraud);
		setDailyTxCount(ex.dailyTxCount);
		setAvgAmount7d(ex.avgAmount7d);
		setFailedTx7d(ex.failedTx7d);
		setCardAge(ex.cardAge);
		setTxDistance(ex.txDistance);
		setRiskScore(ex.riskScore);
		setIsWeekend(ex.isWeekend);
		setTransactionType(ex.transactionType);
		setDeviceType(ex.deviceType);
		setLocationCat(ex.locationCat);
		setMerchantCategory(ex.merchantCategory);
		setAuthMethod(ex.authMethod);
		setFraudLabel(
			(typeof (ex as any).fraudLabel === "number"
				? String((ex as any).fraudLabel)
				: (ex as any).fraudLabel ?? "") as "0" | "1" | ""
		);
		setPrediction(null);
	};
	const [prediction, setPrediction] = useState<{
		result: string;
		confidence: number;
	} | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [recentChecks, setRecentChecks] = useState<FraudDetection[]>(
		[]
	);
	const [isLoadingHistory, setIsLoadingHistory] = useState(true);

	useEffect(() => {
		loadRecentChecks();
		setupRealtimeSubscription();
	}, []);

	const loadRecentChecks = async () => {
		try {
			const supabase = createClient();
			const { data, error } = await supabase
				.from("fraud_detections")
				.select("*")
				.order("created_at", { ascending: false })
				.limit(5);

			if (error) {
				console.log("Database not ready yet:", error.message);
				setRecentChecks([]);
				return;
			}

			setRecentChecks(data || []);
		} catch (error) {
			console.log("Database connection issue:", error);
			setRecentChecks([]);
		} finally {
			setIsLoadingHistory(false);
		}
	};

	const setupRealtimeSubscription = () => {
		const supabase = createClient();

		try {
			const subscription = supabase
				.channel("fraud_detections_changes")
				.on(
					"postgres_changes",
					{
						event: "INSERT",
						schema: "public",
						table: "fraud_detections",
					},
					(payload) => {
						console.log("[v0] New fraud detection:", payload.new);
						setRecentChecks((prev) => [
							payload.new as FraudDetection,
							...prev.slice(0, 4),
						]);
					}
				)
				.subscribe();

			return () => {
				subscription.unsubscribe();
			};
		} catch (error) {
			console.log("Real-time subscription not available:", error);
			return () => {}; // Return empty cleanup function
		}
	};

	const handleDetectFraud = async () => {
		setIsLoading(true);

		try {
			// Build exact 32-dim feature vector per backend/best_run/dqn_features.json order
			const features: number[] = new Array(32).fill(0);
			const amount = Number.parseFloat(transaction.amount);
			features[0] = Number.isFinite(amount) ? amount : 0; // Transaction_Amount
			features[1] = Number.isFinite(Number(accountBalance))
				? Number(accountBalance)
				: 0; // Account_Balance
			features[2] = Number(ipAddressFlag) || 0; // IP_Address_Flag
			features[3] = Number(previousFraud) || 0; // Previous_Fraudulent_Activity
			features[4] = Number.isFinite(Number(dailyTxCount))
				? Number(dailyTxCount)
				: 0; // Daily_Transaction_Count
			features[5] = Number.isFinite(Number(avgAmount7d))
				? Number(avgAmount7d)
				: 0; // Avg_Transaction_Amount_7d
			features[6] = Number.isFinite(Number(failedTx7d))
				? Number(failedTx7d)
				: 0; // Failed_Transaction_Count_7d
			features[7] = Number.isFinite(Number(cardAge))
				? Number(cardAge)
				: 0; // Card_Age
			features[8] = Number.isFinite(Number(txDistance))
				? Number(txDistance)
				: 0; // Transaction_Distance
			features[9] = Number.isFinite(Number(riskScore))
				? Number(riskScore)
				: 0; // Risk_Score
			features[10] = Number(isWeekend) || 0; // Is_Weekend

			// Transaction_Type one-hot (ATM Withdrawal, Bank Transfer, Online, POS) -> indices 11..14
			const txTypes = [
				"ATM Withdrawal",
				"Bank Transfer",
				"Online",
				"POS",
			];
			txTypes.forEach((name, idx) => {
				features[11 + idx] = transactionType === name ? 1 : 0;
			});

			// Device_Type one-hot (Laptop, Mobile, Tablet) -> indices 15..17
			const devTypes = ["Laptop", "Mobile", "Tablet"];
			devTypes.forEach((name, idx) => {
				features[15 + idx] = deviceType === name ? 1 : 0;
			});

			// Location one-hot (London, Mumbai, New York, Sydney, Tokyo) -> indices 18..22
			const locs = [
				"London",
				"Mumbai",
				"New York",
				"Sydney",
				"Tokyo",
			];
			locs.forEach((name, idx) => {
				features[18 + idx] = locationCat === name ? 1 : 0;
			});

			// Merchant_Category one-hot (Clothing, Electronics, Groceries, Restaurants, Travel) -> indices 23..27
			const merchCats = [
				"Clothing",
				"Electronics",
				"Groceries",
				"Restaurants",
				"Travel",
			];
			merchCats.forEach((name, idx) => {
				features[23 + idx] = merchantCategory === name ? 1 : 0;
			});

			// Authentication_Method one-hot (Biometric, OTP, PIN, Password) -> indices 28..31
			const auths = ["Biometric", "OTP", "PIN", "Password"];
			auths.forEach((name, idx) => {
				features[28 + idx] = authMethod === name ? 1 : 0;
			});

			const resp = await fetch("/api/predict", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ features, fraudLabel: fraudLabel === "" ? null : Number(fraudLabel) }),
			});

			if (!resp.ok) {
				const err = await resp.json().catch(() => ({}));
				throw new Error(err?.error || "Prediction failed");
			}

			const data = await resp.json();

			// Apply threshold logic: combine model result with confidence
			const confidence =
				typeof data.confidence === "number" ? data.confidence : 0.5;
			let finalResult = data.result;

			// Only override if confidence is high enough AND model predicts fraud
			if (data.result === "fraud" && confidence >= threshold) {
				// High confidence fraud prediction - show as fraud
				finalResult = "fraud";
			} else if (data.result === "fraud" && confidence < threshold) {
				// Low confidence fraud prediction - override to safe
				finalResult = "safe";
			} else if (data.result === "safe" && confidence >= threshold) {
				// High confidence safe prediction - show as safe
				finalResult = "safe";
			} else if (data.result === "safe" && confidence < threshold) {
				// Low confidence safe prediction - override to fraud
				finalResult = "fraud";
			}

			setPrediction({
				result:
					finalResult === "fraud"
						? "Fraud Detected"
						: "Transaction Safe",
				confidence: confidence,
			});

			setTransaction({
				amount: "",
				merchant: "",
				location: "",
				cardType: "",
			});
			setAccountBalance("");
			setIpAddressFlag("0");
			setPreviousFraud("0");
			setDailyTxCount("");
			setAvgAmount7d("");
			setFailedTx7d("");
			setCardAge("");
			setTxDistance("");
			setRiskScore("");
			setIsWeekend("0");
			setTransactionType("");
			setDeviceType("");
			setLocationCat("");
			setMerchantCategory("");
			setAuthMethod("");
			setFraudLabel("");
		} catch (error) {
			console.error("Error detecting fraud:", error);
		} finally {
			setIsLoading(false);
		}
	};

	const formatTimeAgo = (dateString: string) => {
		const now = new Date();
		const date = new Date(dateString);
		const diffInMinutes = Math.floor(
			(now.getTime() - date.getTime()) / (1000 * 60)
		);

		if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`;
		if (diffInMinutes < 1440)
			return `${Math.floor(diffInMinutes / 60)} hours ago`;
		return `${Math.floor(diffInMinutes / 1440)} days ago`;
	};

	return (
		<div className="space-y-6">
			<div className="text-center space-y-4 py-8 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border">
				<div className="flex justify-center mb-4">
					<div className="p-3 bg-blue-100 rounded-full">
						<Shield className="h-8 w-8 text-blue-600" />
					</div>
				</div>
				<h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
					Fraud Detection
				</h1>
				<p className="text-lg text-gray-600 max-w-2xl mx-auto">
					Advanced machine learning algorithms analyze transaction
					patterns to detect fraudulent activity in real-time
				</p>
				<div className="flex justify-center gap-6 text-sm text-gray-500">
					<div className="flex items-center gap-1">
						<div className="w-2 h-2 bg-green-500 rounded-full"></div>
						<span>Real-time Analysis</span>
					</div>
					<div className="flex items-center gap-1">
						<div className="w-2 h-2 bg-blue-500 rounded-full"></div>
						<span>95%+ Accuracy</span>
					</div>
					<div className="flex items-center gap-1">
						<div className="w-2 h-2 bg-purple-500 rounded-full"></div>
						<span>Instant Results</span>
					</div>
				</div>
			</div>

			{/* Additional numeric fields */}
			<div className="grid grid-cols-2 gap-4">
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Account Balance
					</Label>
					<Input
						value={accountBalance}
						onChange={(e) => setAccountBalance(e.target.value)}
						placeholder="e.g. 5000"
					/>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Daily Transaction Count
					</Label>
					<Input
						value={dailyTxCount}
						onChange={(e) => setDailyTxCount(e.target.value)}
						placeholder="e.g. 3"
					/>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Avg Amount (7d)
					</Label>
					<Input
						value={avgAmount7d}
						onChange={(e) => setAvgAmount7d(e.target.value)}
						placeholder="e.g. 80"
					/>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Failed Tx (7d)
					</Label>
					<Input
						value={failedTx7d}
						onChange={(e) => setFailedTx7d(e.target.value)}
						placeholder="e.g. 0"
					/>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Card Age (days)
					</Label>
					<Input
						value={cardAge}
						onChange={(e) => setCardAge(e.target.value)}
						placeholder="e.g. 365"
					/>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Transaction Distance (km)
					</Label>
					<Input
						value={txDistance}
						onChange={(e) => setTxDistance(e.target.value)}
						placeholder="e.g. 10"
					/>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Risk Score (0-1)
					</Label>
					<Input
						value={riskScore}
						onChange={(e) => setRiskScore(e.target.value)}
						placeholder="e.g. 0.2"
					/>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Is Weekend
					</Label>
					<Select
						value={isWeekend}
						onValueChange={setIsWeekend}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="No/Yes" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="0">No</SelectItem>
							<SelectItem value="1">Yes</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						IP Address Flag
					</Label>
					<Select
						value={ipAddressFlag}
						onValueChange={setIpAddressFlag}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="0/1" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="0">0</SelectItem>
							<SelectItem value="1">1</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Previous Fraudulent Activity
					</Label>
					<Select
						value={previousFraud}
						onValueChange={setPreviousFraud}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="0/1" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="0">0</SelectItem>
							<SelectItem value="1">1</SelectItem>
						</SelectContent>
					</Select>
				</div>
			</div>

			{/* Categorical one-hots */}
			<div className="grid grid-cols-2 gap-4">
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Transaction Type
					</Label>
					<Select
						value={transactionType}
						onValueChange={setTransactionType}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="Select transaction type" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="ATM Withdrawal">
								ATM Withdrawal
							</SelectItem>
							<SelectItem value="Bank Transfer">
								Bank Transfer
							</SelectItem>
							<SelectItem value="Online">Online</SelectItem>
							<SelectItem value="POS">POS</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Device Type
					</Label>
					<Select
						value={deviceType}
						onValueChange={setDeviceType}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="Select device" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="Laptop">Laptop</SelectItem>
							<SelectItem value="Mobile">Mobile</SelectItem>
							<SelectItem value="Tablet">Tablet</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Location Category
					</Label>
					<Select
						value={locationCat}
						onValueChange={setLocationCat}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="Select location" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="London">London</SelectItem>
							<SelectItem value="Mumbai">Mumbai</SelectItem>
							<SelectItem value="New York">New York</SelectItem>
							<SelectItem value="Sydney">Sydney</SelectItem>
							<SelectItem value="Tokyo">Tokyo</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Merchant Category
					</Label>
					<Select
						value={merchantCategory}
						onValueChange={setMerchantCategory}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="Select category" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="Clothing">Clothing</SelectItem>
							<SelectItem value="Electronics">Electronics</SelectItem>
							<SelectItem value="Groceries">Groceries</SelectItem>
							<SelectItem value="Restaurants">Restaurants</SelectItem>
							<SelectItem value="Travel">Travel</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-2">
					<Label className="text-sm font-medium text-gray-700">
						Authentication Method
					</Label>
					<Select
						value={authMethod}
						onValueChange={setAuthMethod}>
						<SelectTrigger className="w-full">
							<SelectValue placeholder="Select method" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="Biometric">Biometric</SelectItem>
							<SelectItem value="OTP">OTP</SelectItem>
							<SelectItem value="PIN">PIN</SelectItem>
							<SelectItem value="Password">Password</SelectItem>
						</SelectContent>
					</Select>
				</div>
				<div className="space-y-2">
					<Label
						htmlFor="amount"
						className="text-sm font-medium text-gray-700">
						Amount
					</Label>
					<div className="relative">
						<DollarSign className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
						<Input
							id="amount"
							type="number"
							placeholder="0.00"
							className="pl-9 border-gray-200 focus:border-blue-400 focus:ring-blue-400"
							value={transaction.amount}
							onChange={(e) =>
								setTransaction({
									...transaction,
									amount: e.target.value,
								})
							}
						/>
					</div>
				</div>
			</div>

			<div className="grid lg:grid-cols-2 gap-6">
				<Card className="shadow-lg border-0 bg-white">
					<CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-t-lg">
						<CardTitle className="text-xl flex items-center gap-2">
							<Shield className="h-5 w-5 text-blue-600" />
							Transaction Analyzer
						</CardTitle>
						<CardDescription>
							Enter transaction details for instant fraud detection
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-6 p-6">
						<div className="space-y-3">
							<Label className="text-sm font-semibold text-gray-700">
								Try These Examples, Each of them can only use once:
							</Label>
							<div className="grid grid-cols-1 gap-2">
								{csvExamples.map((ex, i) => (
									<Button
										key={`csv-${i}`}
										variant="secondary"
										size="sm"
										onClick={() => applyExample(ex)}
										className="justify-start text-left h-auto p-3">
										{ex.label}
									</Button>
								))}
							</div>
						</div>

						{/* Existing form fields */}
						<div className="grid grid-cols-2 gap-4"></div>

						<Button
							onClick={handleDetectFraud}
							disabled={isLoading}
							className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold shadow-lg transition-all duration-200">
							{isLoading ? (
								<>
									<div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
									Analyzing Transaction...
								</>
							) : (
								<>
									<Shield className="h-5 w-5 mr-2" />
									Analyze for Fraud
								</>
							)}
						</Button>

						{prediction && (
							<div
								className={`mt-6 p-6 rounded-xl border-2 ${
									prediction.result === "Fraud Detected"
										? "bg-red-50 border-red-200"
										: "bg-green-50 border-green-200"
								}`}>
								<div className="flex items-center justify-between mb-3">
									<span className="text-lg font-semibold text-gray-800">
										Analysis Result:
									</span>
									<Badge
										variant={
											prediction.result === "Fraud Detected"
												? "destructive"
												: "default"
										}
										className="text-sm px-3 py-1">
										{prediction.result === "Fraud Detected" ? (
											<>
												<AlertTriangle className="h-4 w-4 mr-1" />{" "}
												FRAUD DETECTED
											</>
										) : (
											<>
												<Shield className="h-4 w-4 mr-1" />{" "}
												TRANSACTION SAFE
											</>
										)}
									</Badge>
								</div>
								<div className="space-y-2">
									<div className="flex justify-between items-center">
										<span className="text-sm font-medium text-gray-600">
											Confidence Score:
										</span>
										<span className="text-lg font-bold">
											{(prediction.confidence * 100).toFixed(1)}%
										</span>
									</div>
									<div className="w-full bg-gray-200 rounded-full h-2">
										<div
											className={`h-2 rounded-full transition-all duration-500 ${
												prediction.result === "Fraud Detected"
													? "bg-red-500"
													: "bg-green-500"
											}`}
											style={{
												width: `${prediction.confidence * 100}%`,
											}}></div>
									</div>
								</div>
							</div>
						)}
					</CardContent>
				</Card>

				<Card className="shadow-lg border-0 bg-white">
					<CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-t-lg">
						<CardTitle className="text-xl flex items-center gap-2">
							<Clock className="h-5 w-5 text-green-600" />
							Live Detection Feed
						</CardTitle>
						<CardDescription>
							Real-time fraud detection history
						</CardDescription>
					</CardHeader>
					<CardContent className="p-6">
						<div className="space-y-3">
							{isLoadingHistory ? (
								<div className="text-center py-8">
									<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
									<p className="text-sm text-muted-foreground">
										Loading detection history...
									</p>
								</div>
							) : recentChecks.length > 0 ? (
								recentChecks.map((item) => (
									<div
										key={item.id}
										className="flex items-center justify-between p-4 rounded-lg border bg-gradient-to-r from-gray-50 to-white hover:shadow-md transition-shadow">
										<div className="flex-1">
											<div className="flex items-center gap-2 mb-2">
												<span className="text-lg font-semibold text-gray-800">
													${(item.transaction_amount || 0).toFixed(2)}
												</span>
												<span className="text-sm text-gray-600">
													at {item.merchant_name}
												</span>
											</div>
											<div className="flex items-center gap-4 text-xs text-gray-500">
												<span className="flex items-center gap-1">
													<MapPin className="h-3 w-3" />
													{item.location}
												</span>
												<span className="flex items-center gap-1">
													<Clock className="h-3 w-3" />
													{formatTimeAgo(item.created_at)}
												</span>
												<span className="font-medium">
													{(
														(item.confidence_score || 0) * 100
													).toFixed(0)}
													% confidence
												</span>
											</div>
										</div>
										<Badge
											variant={
												item.prediction_result === "fraud"
													? "destructive"
													: "default"
											}
											className="text-xs font-semibold">
											{item.prediction_result === "fraud"
												? "FRAUD"
												: "SAFE"}
										</Badge>
									</div>
								))
							) : (
								<div className="text-center py-8">
									<Shield className="h-12 w-12 text-gray-300 mx-auto mb-3" />
									<p className="text-gray-500 mb-2">
										No recent detections
									</p>
									<p className="text-sm text-gray-400">
										Try analyzing a transaction above to see results
										here
									</p>
								</div>
							)}
						</div>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}
