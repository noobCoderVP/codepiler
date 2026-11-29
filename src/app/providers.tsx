"use client";

import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "next-themes";
import Toaster from "@/components/ui/Toaster";

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
        >
            {/* animations are skipped for people who ask their system for reduced motion */}
            <MotionConfig reducedMotion="user">{children}</MotionConfig>
            <Toaster />
        </ThemeProvider>
    );
}
