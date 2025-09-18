import type React from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navigation } from "@/components/navigation";
import { ThresholdProvider } from "@/contexts/ThresholdContext";

const geistSans = Geist({
	subsets: ["latin"],
	variable: "--font-geist-sans",
});

const geistMono = Geist_Mono({
	subsets: ["latin"],
	variable: "--font-geist-mono",
});

export const metadata: Metadata = {
	title: "FraudGuard - Fraud Detection",
	description: "Advanced fraud detection using machine learning",
	generator: "v0.app",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en">
			<body
				className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased bg-background text-foreground`}>
				<ThresholdProvider>
					<Navigation />
					<main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
						{children}
					</main>
				</ThresholdProvider>
			</body>
		</html>
	);
}
