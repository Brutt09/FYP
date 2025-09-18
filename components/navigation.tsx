"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Shield, BarChart3, History, Settings } from "lucide-react";

const navigation = [
	{ name: "Fraud Detection", href: "/", icon: Shield },
	{ name: "Analytics", href: "/analytics", icon: BarChart3 },
	{ name: "Settings", href: "/settings", icon: Settings },
];

export function Navigation() {
	const pathname = usePathname();

	return (
		<nav className="bg-card border-b border-border">
			<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
				<div className="flex justify-between h-16">
					<div className="flex">
						<div className="flex-shrink-0 flex items-center">
							<Shield className="h-8 w-8 text-primary" />
							<span className="ml-2 text-xl font-bold text-foreground">
								FraudGuard
							</span>
						</div>
						<div className="hidden sm:ml-6 sm:flex sm:space-x-8">
							{navigation.map((item) => {
								const Icon = item.icon;
								return (
									<Link
										key={item.name}
										href={item.href}
										className={cn(
											"inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium",
											pathname === item.href
												? "border-primary text-foreground"
												: "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
										)}>
										<Icon className="h-4 w-4 mr-2" />
										{item.name}
									</Link>
								);
							})}
						</div>
					</div>
				</div>
			</div>
		</nav>
	);
}
