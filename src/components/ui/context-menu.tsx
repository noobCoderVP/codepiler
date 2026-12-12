"use client";

import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";

export const ContextMenu = ContextMenuPrimitive.Root;
export const ContextMenuTrigger = ContextMenuPrimitive.Trigger;

/** A right-click menu, styled like the dropdown menus. */
export function ContextMenuContent({
    children,
    onCloseAutoFocus
}: {
    children: React.ReactNode;
    /** Called as the menu gives focus back to what was right-clicked; may prevent it. */
    onCloseAutoFocus?: (event: Event) => void;
}) {
    return (
        <ContextMenuPrimitive.Portal>
            <ContextMenuPrimitive.Content
                onCloseAutoFocus={onCloseAutoFocus}
                className="z-50 min-w-[13rem] overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1 shadow-[0_8px_32px_rgba(15,23,42,0.16)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
            >
                {children}
            </ContextMenuPrimitive.Content>
        </ContextMenuPrimitive.Portal>
    );
}

export function ContextMenuItem({
    children,
    onSelect,
    shortcut,
    disabled
}: {
    children: React.ReactNode;
    onSelect: () => void;
    /** Shown on the right, e.g. "Alt+W". */
    shortcut?: string;
    disabled?: boolean;
}) {
    return (
        <ContextMenuPrimitive.Item
            onSelect={onSelect}
            disabled={disabled}
            className="flex cursor-pointer select-none items-center gap-4 rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-45 data-[highlighted]:bg-[var(--surface-muted)]"
        >
            <span className="flex-1">{children}</span>
            {shortcut && (
                <span className="text-[11px] text-[var(--text-secondary)]">{shortcut}</span>
            )}
        </ContextMenuPrimitive.Item>
    );
}

export function ContextMenuSeparator() {
    return <ContextMenuPrimitive.Separator className="my-1 h-px bg-[var(--border)]" />;
}
