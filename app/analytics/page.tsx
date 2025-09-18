"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
	TrendingUp,
	TrendingDown,
	Shield,
	AlertTriangle,
} from "lucide-react";
import {
	BarChart,
	Bar,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	ResponsiveContainer,
	PieChart,
	Pie,
	Cell,
} from "recharts";

type DetectionRow = {
	id: string;
	transaction_amount: number;
	merchant_name: string | null;
	location: string | null;
	card_type: string | null;
	transaction_time: string;
	prediction_result: "fraud" | "safe";
	confidence_score: number;
	created_at: string;
};

type AnalyticsData = {
	totalChecks: number;
	fraudDetected: number;
	safeTransactions: number;
	fraudRate: number;
	dailyStats: Array<{ date: string; fraud: number; safe: number }>;
	topMerchants: Array<{
		merchant: string;
		count: number;
		fraudCount: number;
	}>;
};

type EventRow = { id: string; message: string; created_at: string };

const COLORS = ["#ef4444", "#22c55e"];

export default function AnalyticsPage() {
	const [analytics, setAnalytics] = useState<AnalyticsData | null>(
		null
	);
	const [isLoading, setIsLoading] = useState(true);
	const [events, setEvents] = useState<EventRow[]>([]);
	const [eventsErr, setEventsErr] = useState<string | null>(null);

	useEffect(() => {
		const supabase = createClient();
		let unsubscribed = false;
		let ch1: any;
		let ch2: any;

		const load = async () => {
			try {
				await Promise.all([
					loadAnalytics(supabase, setAnalytics),
					loadEvents(supabase, setEvents, setEventsErr),
				]);

				// realtime updates for detections
				ch1 = supabase
					.channel("fraud_detections_analytics")
					.on(
						"postgres_changes",
						{
							event: "INSERT",
							schema: "public",
							table: "fraud_detections",
						},
						async () => {
							if (!unsubscribed)
								await loadAnalytics(supabase, setAnalytics);
						}
					)
					.subscribe();

				// realtime updates for events
				ch2 = supabase
					.channel("events-stream-analytics")
					.on(
						"postgres_changes",
						{ event: "INSERT", schema: "public", table: "events" },
						(payload) => {
							if (unsubscribed) return;
							setEvents((prev) =>
								[payload.new as EventRow, ...prev].slice(0, 50)
							);
						}
					)
					.subscribe();
			} finally {
				setIsLoading(false);
			}
		};

		load();
		return () => {
			unsubscribed = true;
			if (ch1) supabase.removeChannel(ch1);
			if (ch2) supabase.removeChannel(ch2);
		};
	}, []);

	if (isLoading) {
		return (
			<div className="flex items-center justify-center h-64">
				<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
			</div>
		);
	}

	if (!analytics) {
		return (
			<div className="text-center py-12">
				<p className="text-gray-500">No analytics data available</p>
			</div>
		);
	}

	const pieData = [
		{
			name: "Fraud",
			value: analytics.fraudDetected,
			color: COLORS[0],
		},
		{
			name: "Safe",
			value: analytics.safeTransactions,
			color: COLORS[1],
		},
	];

	return (
		<div className="space-y-6 p-6">
			<div>
				<h1 className="text-3xl font-bold text-gray-900">
					Analytics Dashboard
				</h1>
				<p className="text-gray-600">
					Fraud detection insights and trends
				</p>
			</div>

			{/* Stats Cards */}
			<div className="grid grid-cols-1 md:grid-cols-4 gap-6">
				<Card>
					<CardContent className="p-6">
						<div className="flex items-center justify-between">
							<div>
								<p className="text-sm font-medium text-gray-600">
									Total Checks
								</p>
								<p className="text-2xl font-bold text-gray-900">
									{analytics.totalChecks}
								</p>
							</div>
							<Shield className="h-8 w-8 text-blue-600" />
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardContent className="p-6">
						<div className="flex items-center justify-between">
							<div>
								<p className="text-sm font-medium text-gray-600">
									Fraud Detected
								</p>
								<p className="text-2xl font-bold text-red-600">
									{analytics.fraudDetected}
								</p>
							</div>
							<AlertTriangle className="h-8 w-8 text-red-600" />
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardContent className="p-6">
						<div className="flex items-center justify-between">
							<div>
								<p className="text-sm font-medium text-gray-600">
									Safe Transactions
								</p>
								<p className="text-2xl font-bold text-green-600">
									{analytics.safeTransactions}
								</p>
							</div>
							<TrendingUp className="h-8 w-8 text-green-600" />
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardContent className="p-6">
						<div className="flex items-center justify-between">
							<div>
								<p className="text-sm font-medium text-gray-600">
									Fraud Rate
								</p>
								<p className="text-2xl font-bold text-orange-600">
									{analytics.fraudRate.toFixed(1)}%
								</p>
							</div>
							<TrendingDown className="h-8 w-8 text-orange-600" />
						</div>
					</CardContent>
				</Card>
			</div>

			{/* Charts */}
			<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
				<Card>
					<CardHeader>
						<CardTitle>Daily Detection Trends</CardTitle>
						<CardDescription>
							Fraud vs Safe transactions over the last 7 days
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer
							width="100%"
							height={300}>
							<BarChart data={analytics.dailyStats}>
								<CartesianGrid strokeDasharray="3 3" />
								<XAxis dataKey="date" />
								<YAxis />
								<Tooltip />
								<Bar
									dataKey="fraud"
									fill="#ef4444"
									name="Fraud"
								/>
								<Bar
									dataKey="safe"
									fill="#22c55e"
									name="Safe"
								/>
							</BarChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle>Fraud Distribution</CardTitle>
						<CardDescription>
							Overall fraud vs safe transaction ratio
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer
							width="100%"
							height={300}>
							<PieChart>
								<Pie
									data={pieData}
									cx="50%"
									cy="50%"
									outerRadius={80}
									dataKey="value"
									label={({ name, percent }) =>
										`${name} ${((percent ?? 0) * 100).toFixed(0)}%`
									}>
									{pieData.map((entry, index) => (
										<Cell
											key={`cell-${index}`}
											fill={entry.color}
										/>
									))}
								</Pie>
								<Tooltip />
							</PieChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>
			</div>

			{/* Top Merchants */}
			<Card>
				<CardHeader>
					<CardTitle>Top Merchants by Transaction Volume</CardTitle>
					<CardDescription>
						Merchants with the most fraud checks
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="space-y-4">
						{analytics.topMerchants.map((m, index) => (
							<div
								key={`${m.merchant}-${index}`}
								className="flex items-center justify-between p-4 border rounded-lg">
								<div className="flex items-center gap-3">
									<span className="text-sm font-medium text-gray-500">
										#{index + 1}
									</span>
									<span className="font-medium">
										{m.merchant || "Unknown"}
									</span>
								</div>
								<div className="flex items-center gap-4">
									<span className="text-sm text-gray-600">
										{m.count} checks
									</span>
									<Badge
										variant={
											m.fraudCount > 0 ? "destructive" : "default"
										}>
										{m.fraudCount} fraud
									</Badge>
								</div>
							</div>
						))}
					</div>
				</CardContent>
			</Card>

			{/* Events stream */}
			<Card>
				<CardHeader>
					<CardTitle>Events</CardTitle>
					<CardDescription>Real-time prediction log</CardDescription>
				</CardHeader>
				<CardContent>
					{eventsErr ? (
						<div className="p-4 text-red-600">Error: {eventsErr}</div>
					) : (
						<ul className="space-y-2">
							{events.map((r) => (
								<li
									key={r.id}
									className="rounded border p-3">
									<div className="text-sm opacity-70">
										{new Date(r.created_at).toLocaleString()}
									</div>
									<div>{r.message}</div>
								</li>
							))}
						</ul>
					)}
				</CardContent>
			</Card>
		</div>
	);
}

async function loadAnalytics(
	supabase: ReturnType<typeof createClient>,
	set: (a: AnalyticsData | null) => void
) {
	const { data: allDetections, error } = await supabase
		.from("fraud_detections")
		.select("*")
		.order("created_at", { ascending: false })
		.limit(500);

	if (error || !allDetections) {
		set(null);
		return;
	}

	const rows = allDetections as DetectionRow[];
	const totalChecks = rows.length;
	const fraudDetected = rows.filter(
		(d) => d.prediction_result === "fraud"
	).length;
	const safeTransactions = totalChecks - fraudDetected;
	const fraudRate =
		totalChecks > 0 ? (fraudDetected / totalChecks) * 100 : 0;

	const dailyStats: Array<{
		date: string;
		fraud: number;
		safe: number;
	}> = [];
	for (let i = 6; i >= 0; i--) {
		const date = new Date();
		date.setDate(date.getDate() - i);
		const dateStr = date.toISOString().split("T")[0];
		const dayDetections = rows.filter(
			(d) =>
				(d.created_at || d.transaction_time).split("T")[0] === dateStr
		);
		dailyStats.push({
			date: date.toLocaleDateString("en-US", {
				month: "short",
				day: "numeric",
			}),
			fraud: dayDetections.filter(
				(d) => d.prediction_result === "fraud"
			).length,
			safe: dayDetections.filter(
				(d) => d.prediction_result === "safe"
			).length,
		});
	}

	const merchantStats = rows.reduce((acc, d) => {
		const key = d.merchant_name || "Unknown";
		if (!acc[key]) acc[key] = { count: 0, fraudCount: 0 };
		acc[key].count++;
		if (d.prediction_result === "fraud") acc[key].fraudCount++;
		return acc;
	}, {} as Record<string, { count: number; fraudCount: number }>);

	const topMerchants = Object.entries(merchantStats)
		.map(([merchant, s]) => ({ merchant, ...s }))
		.sort((a, b) => b.count - a.count)
		.slice(0, 5);

	set({
		totalChecks,
		fraudDetected,
		safeTransactions,
		fraudRate,
		dailyStats,
		topMerchants,
	});
}

async function loadEvents(
	supabase: ReturnType<typeof createClient>,
	set: (e: EventRow[]) => void,
	setErr: (e: string | null) => void
) {
	try {
		const { data, error } = await supabase
			.from("events")
			.select("*")
			.order("created_at", { ascending: false })
			.limit(50);
		if (error) throw error;
		set((data ?? []) as EventRow[]);
	} catch (e: any) {
		setErr(e?.message ?? "Unknown error");
	}
}
