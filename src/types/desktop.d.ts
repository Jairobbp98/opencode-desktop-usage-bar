// The subset of the Desktop 1.14 contract used by the shared settings page.
// Tool-specific host services are typed next to their callers.
export interface SettingsContext {
    CreateSignal(): { Fire(): void }
    GetService(name: "I18n"): { T(key: string, values: Record<string, string | number>): string }
    GetService(name: "Layout"): { OpenSettings(pageId: string): void }
    AddSettingsPage(page: {
        id: string
        title: string
        icon: string
        render(): unknown
    }): void
}

export interface SettingsUI {
    button(props: {
        key: string
        text: string
        pressed: boolean
        variant: "primary" | "ghost"
        onPress(): void
    }): unknown
    col(props: { gap: number; w: "full" }, children: unknown[]): unknown
    row(props: { gap: number }, children: unknown[]): unknown
}

export interface Tool {
    id: string
    title(): string
    enter?(): void
    render(): unknown
}

export type ToolSetup<Context, UI, Task> = (environment: {
    ctx: Context
    ui: UI
    task: Task
    t(key: string): string
    refresh(): void
    open(id: string): void
}) => Tool
