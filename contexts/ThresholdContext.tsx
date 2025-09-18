"use client";

import {
	createContext,
	useContext,
	useState,
	ReactNode,
} from "react";

interface ThresholdContextType {
	threshold: number;
	setThreshold: (threshold: number) => void;
}

const ThresholdContext = createContext<
	ThresholdContextType | undefined
>(undefined);

export function ThresholdProvider({
	children,
}: {
	children: ReactNode;
}) {
	const [threshold, setThreshold] = useState(0.8);

	return (
		<ThresholdContext.Provider value={{ threshold, setThreshold }}>
			{children}
		</ThresholdContext.Provider>
	);
}

export function useThreshold() {
	const context = useContext(ThresholdContext);
	if (context === undefined) {
		throw new Error(
			"useThreshold must be used within a ThresholdProvider"
		);
	}
	return context;
}
