"use client";

import { motion } from "framer-motion";
import AppHeader from "./AppHeader";

import AppTutorial from "../app/AppTutorial";
import RepoExplorer from "../repo/RepoExplorer";
import OneFileViewer from "../viewer/OneFileViewer";

import { Group, Panel, Separator } from "react-resizable-panels";
import { NARROW, useMediaQuery } from "@/lib/use-media-query";

export default function MainLayout() {
    // stack the explorer above the viewer on phones instead of squeezing them side by side
    const narrow = useMediaQuery(NARROW);

    return (
        <div className="flex h-screen flex-col" style={{ background: "var(--background)" }}>
            <AppHeader />
            <AppTutorial />

            <main className="flex-1 overflow-hidden p-2 md:p-4">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="h-full rounded-xl overflow-hidden"
                    style={{
                        background: "var(--surface)",
                        boxShadow: "var(--shadow-md)"
                    }}
                >
                    <Group
                        key={narrow ? "vertical" : "horizontal"}
                        orientation={narrow ? "vertical" : "horizontal"}
                        className="flex h-full"
                    >
                        <Panel
                            defaultSize={narrow ? "60%" : "29%"}
                            minSize={narrow ? "20%" : "22%"}
                            maxSize={narrow ? "70%" : "45%"}
                        >
                            <div className="h-full flex flex-col bg-[var(--surface)]">
                                <RepoExplorer />
                            </div>
                        </Panel>

                        {narrow ? (
                            <Separator className="relative h-3 cursor-row-resize bg-[var(--surface-muted)]">
                                <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-[var(--accent)]/70" />
                            </Separator>
                        ) : (
                            <Separator className="relative w-4 cursor-col-resize bg-[var(--surface-muted)]">
                                <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-[var(--accent)]/70" />
                                <div className="absolute inset-y-4 left-1/2 w-[7px] -translate-x-1/2 rounded-full border border-[var(--border)] bg-[var(--surface)]" />
                            </Separator>
                        )}

                        <Panel
                            defaultSize={narrow ? "40%" : "71%"}
                            minSize={narrow ? "20%" : "40%"}
                        >
                            <div className="h-full flex flex-col bg-[var(--surface)]">
                                <OneFileViewer />
                            </div>
                        </Panel>
                    </Group>
                </motion.div>
            </main>
        </div>
    );
}
