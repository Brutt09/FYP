"use client";

import { useEffect, useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
	Settings,
	Shield,
	Bell,
	Database,
	Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useThreshold } from "@/contexts/ThresholdContext";

export default function SettingsPage() {
	const { threshold, setThreshold } = useThreshold();
	const [settings, setSettings] = useState({
		emailNotifications: true,
		realTimeAlerts: false,
		autoBlock: false,
		retentionDays: 90,
	});
	const [isDeleting, setIsDeleting] = useState(false);
	const [jobId, setJobId] = useState<string | null>(null);
	const [jobStatus, setJobStatus] = useState<string | null>(null);
	const [artifactDir, setArtifactDir] = useState<string | null>(null);
	const [artifactPrefix, setArtifactPrefix] = useState<string | null>(
		null
	);
	const [isTraining, setIsTraining] = useState(false);
	const [progress, setProgress] = useState<number | null>(null);
	const [storageBucket, setStorageBucket] = useState<string | null>(
		null
	);
	const [storageKey, setStorageKey] = useState<string | null>(null);
	const [isCollecting, setIsCollecting] = useState(false);

	// Persist keys for resuming after navigation/refresh
	const LS_JOB_ID = "trainJobId";
	const LS_ART_DIR = "trainArtifactDir";
	const LS_ART_PREFIX = "trainArtifactPrefix";

	const handleSaveSettings = () => {
		// In a real app, you'd save these to a user preferences table
		console.log("Settings saved:", settings);
	};

	const handleClearHistory = async () => {
		if (
			!confirm(
				"Are you sure you want to clear all fraud detection history? This action cannot be undone."
			)
		) {
			return;
		}

		setIsDeleting(true);
		try {
			const supabase = createClient();
			const { error } = await supabase
				.from("fraud_detections")
				.delete()
				.neq("id", "00000000-0000-0000-0000-000000000000");

			if (!error) {
				alert("History cleared successfully");
			} else {
				alert("Error clearing history");
			}
		} catch (error) {
			console.error("Error:", error);
			alert("Error clearing history");
		} finally {
			setIsDeleting(false);
		}
	};

	const startTraining = async () => {
		try {
			setIsTraining(true);
			setJobStatus(null);
			setArtifactDir(null);
			setArtifactPrefix(null);
			setProgress(null);
			const resp = await fetch("/api/train/enqueue", {
				method: "POST",
			});
			const data = await resp.json();
			if (!resp.ok) throw new Error(data?.error || "enqueue failed");
			setJobId(data.job_id);
			try {
				localStorage.setItem(LS_JOB_ID, String(data.job_id));
				localStorage.removeItem(LS_ART_DIR);
				localStorage.removeItem(LS_ART_PREFIX);
			} catch {}
			setStorageBucket(data.storage_bucket || null);
			setStorageKey(data.storage_key || null);
		} catch (e) {
			alert((e as Error).message);
			setIsTraining(false);
		}
	};

	// On mount, resume last job/artifacts if present
	useEffect(() => {
		try {
			const savedJob = localStorage.getItem(LS_JOB_ID);
			const savedDir = localStorage.getItem(LS_ART_DIR);
			const savedPrefix = localStorage.getItem(LS_ART_PREFIX);
			if (savedJob && !jobId) {
				setJobId(savedJob);
				setIsTraining(true);
			}
			if (savedDir && !artifactDir) setArtifactDir(savedDir);
			if (savedPrefix && !artifactPrefix)
				setArtifactPrefix(savedPrefix);
		} catch {}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		if (!jobId) return;
		let cancelled = false;
		const interval = setInterval(async () => {
			try {
				const resp = await fetch(
					`/api/train/status?job_id=${encodeURIComponent(jobId)}`
				);
				const data = await resp.json();
				if (!resp.ok) throw new Error(data?.error || "status error");
				if (cancelled) return;
				setJobStatus(data.status || null);
				const p =
					typeof data?.meta?.progress === "number"
						? data.meta.progress
						: null;
				setProgress(p);
				if (
					data.status === "finished" &&
					(data.result?.artifact_dir || data.result?.artifact_prefix)
				) {
					setArtifactDir(data.result.artifact_dir || null);
					setArtifactPrefix(data.result.artifact_prefix || null);
					try {
						if (data.result?.artifact_dir)
							localStorage.setItem(
								LS_ART_DIR,
								data.result.artifact_dir
							);
						if (data.result?.artifact_prefix)
							localStorage.setItem(
								LS_ART_PREFIX,
								data.result.artifact_prefix
							);
					} catch {}
					clearInterval(interval);
					setIsTraining(false);
				}
			} catch (e) {
				// ignore transient errors
			}
		}, 6000);
		return () => {
			cancelled = true;
			clearInterval(interval);
		};
	}, [jobId]);

	const collectArtifacts = async () => {
		if (!artifactDir || !jobId) return;
		try {
			setIsCollecting(true);
			const resp = await fetch("/api/train/collect", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					artifact_dir: artifactDir,
					job_id: jobId,
				}),
			});
			const data = await resp.json();
			if (!resp.ok) throw new Error(data?.error || "collect failed");
			if (data?.artifact_prefix)
				setArtifactPrefix(data.artifact_prefix);
		} catch (e) {
			alert((e as Error).message);
		} finally {
			setIsCollecting(false);
		}
	};

	const activateModel = async () => {
		if (!artifactDir && !artifactPrefix) return;
		try {
			const resp = await fetch("/api/train/activate", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(
					artifactPrefix
						? { artifact_prefix: artifactPrefix }
						: { artifact_dir: artifactDir, delete_candidate: true }
				),
			});
			const data = await resp.json();
			if (!resp.ok) throw new Error(data?.error || "activate failed");
			alert("Activated new model and reloaded.");
			try {
				localStorage.removeItem(LS_JOB_ID);
				localStorage.removeItem(LS_ART_DIR);
				localStorage.removeItem(LS_ART_PREFIX);
			} catch {}
		} catch (e) {
			alert((e as Error).message);
		}
	};

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-3xl font-bold text-gray-900">Settings</h1>
				<p className="text-gray-600">
					Configure your fraud detection preferences
				</p>
			</div>

			{/* Detection Settings */}
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Shield className="h-5 w-5" />
						Detection Settings
					</CardTitle>
					<CardDescription>
						Configure fraud detection parameters
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-6">
					<div className="space-y-2">
						<Label>Fraud Detection Threshold</Label>
						<div className="px-3">
							<Slider
								value={[threshold]}
								onValueChange={(value) => setThreshold(value[0])}
								max={1}
								min={0.1}
								step={0.05}
								className="w-full"
							/>
						</div>
						<div className="flex justify-between text-sm text-gray-500">
							<span>Less Sensitive (0.1)</span>
							<span>Current: {threshold.toFixed(2)}</span>
							<span>More Sensitive (1.0)</span>
						</div>
						<p className="text-sm text-gray-600">
							Higher values mean more transactions will be flagged as
							potential fraud
						</p>
					</div>

					<div className="flex items-center justify-between">
						<div className="space-y-0.5">
							<Label>Auto-block Suspicious Transactions</Label>
							<p className="text-sm text-gray-600">
								Automatically block transactions flagged as fraud
							</p>
						</div>
						<Switch
							checked={settings.autoBlock}
							onCheckedChange={(checked) =>
								setSettings({ ...settings, autoBlock: checked })
							}
						/>
					</div>
				</CardContent>
			</Card>

			{/* Model Training */}
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Database className="h-5 w-5" />
						Model Training
					</CardTitle>
					<CardDescription>
						Trigger background training using labeled data
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					<div className="flex items-center gap-3">
						<Button
							onClick={startTraining}
							disabled={isTraining}>
							{isTraining ? "Enqueued..." : "Train new model"}
						</Button>
						{jobId && (
							<span className="text-sm text-gray-600">
								Job: {jobId}
							</span>
						)}
					</div>
					{jobStatus && (
						<div className="text-sm text-gray-700">
							<div>
								Status:{" "}
								<span className="font-medium">{jobStatus}</span>
							</div>
							{progress !== null && <div>Progress: {progress}%</div>}
						</div>
					)}
				
					{(artifactPrefix || artifactDir) && (
						<div className="flex items-center gap-3">
							<Button
								onClick={activateModel}
								variant="secondary">
								Use the new model
							</Button>
							{artifactPrefix ? (
								<span className="text-xs text-gray-500 break-all">
									{artifactPrefix}
								</span>
							) : (
								<span className="text-xs text-gray-500 break-all">
									{artifactDir}
								</span>
							)}
						</div>
					)}
				</CardContent>
			</Card>

			{/* Model Information */}
			<Card>
				<CardHeader>
					<CardTitle>Model Information</CardTitle>
					<CardDescription>
						Details about the fraud detection model
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<Label className="text-sm font-medium">
								Model Type
							</Label>
							<p className="text-sm text-gray-600">
								Deep Q-Network (DQN)
							</p>
						</div>
						<div>
							<Label className="text-sm font-medium">Framework</Label>
							<p className="text-sm text-gray-600">
								Stable-Baselines3 + PyTorch
							</p>
						</div>
						<div>
							<Label className="text-sm font-medium">
								Input Features
							</Label>
							<p className="text-sm text-gray-600">32 dimensions</p>
						</div>
						<div>
							<Label className="text-sm font-medium">
								Training Steps
							</Label>
							<p className="text-sm text-gray-600">
								200,000 timesteps
							</p>
						</div>
					</div>
					<div className="flex gap-2">
						<Badge variant="outline">Reinforcement Learning</Badge>
						<Badge variant="outline">Real-time Detection</Badge>
						<Badge variant="outline">High Accuracy</Badge>
					</div>
				</CardContent>
			</Card>

			{/* Save Button */}
			<div className="flex justify-end">
				<Button
					onClick={handleSaveSettings}
					className="flex items-center gap-2">
					<Settings className="h-4 w-4" />
					Save Settings
				</Button>
			</div>
		</div>
	);
}
