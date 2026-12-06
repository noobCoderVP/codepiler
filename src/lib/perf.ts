// Import timings for performance work. Off unless localStorage.codepiler_perf is "1", so
// every call is a no-op for users. Phases also show in DevTools → Performance as measures.

let enabled: boolean | undefined;
const phases: Record<string, number> = {};
const longTasks: number[] = [];
let observer: PerformanceObserver | null = null;

function isEnabled() {
    if (enabled === undefined) {
        try {
            enabled = localStorage.getItem("codepiler_perf") === "1";
        } catch {
            enabled = false;
        }
    }
    return enabled;
}

/** Starts a new report: clears earlier timings and begins counting long tasks. */
export function perfReset() {
    if (!isEnabled()) return;
    for (const key of Object.keys(phases)) delete phases[key];
    longTasks.length = 0;

    if (!observer && PerformanceObserver.supportedEntryTypes?.includes("longtask")) {
        observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) longTasks.push(entry.duration);
        });
        observer.observe({ type: "longtask" });
    }
    performance.mark("codepiler:total");
}

export function perfStart(label: string) {
    if (isEnabled()) performance.mark(`codepiler:${label}`);
}

export function perfEnd(label: string) {
    if (!isEnabled()) return;
    try {
        const measure = performance.measure(`codepiler ${label}`, `codepiler:${label}`);
        phases[label] = Math.round(measure.duration);
    } catch {
        // the start mark is missing, e.g. a phase this import didn't run
    }
}

/** Logs the phases of the import since perfReset, with the long tasks seen meanwhile. */
export function perfReport() {
    if (!isEnabled()) return;
    perfEnd("total");
    // eslint-disable-next-line no-console -- an opt-in debug report
    console.table({
        ...phases,
        "long tasks": longTasks.length,
        "longest task": Math.round(Math.max(0, ...longTasks))
    });
}
