// Desktop 1.14 services and domain values used by Usage Bottom Bar.
export type AccountId = "codex" | "claude" | "go"

export interface Account {
    id: AccountId
    title: string
    icon: string
    source: string
}

export interface Preferences {
    visible: boolean
    codex: boolean
    claude: boolean
    go: boolean
    bars: boolean
    remaining: boolean
    resets: boolean
    alerts: boolean
    interval: number
    threshold: number
    afterReply: boolean
}

export type BooleanPreferenceKey = "visible" | "codex" | "claude" | "go" | "bars" |
    "remaining" | "resets" | "alerts" | "afterReply"
export type NumberPreferenceKey = "interval" | "threshold"
export type PreferenceKey = BooleanPreferenceKey | NumberPreferenceKey

export interface UsageRow {
    label: string | number
    used: number
    reset: number | null
}

export interface GitRepository {
    name: string
    branch?: string | null | undefined
    commit?: string | undefined
    commitSubject?: string | undefined
    dirty: boolean | null
    remote?: string | null | undefined
}

export interface GitLocation {
    serverId?: string | undefined
    directory: string
}

export interface AccountState {
    rows?: UsageRow[] | undefined
    error?: boolean | null | undefined
    successAt?: number | undefined
    busy?: boolean | undefined
    spinning?: boolean | undefined
    at?: number | undefined
    manualAt?: number | undefined
    warned?: boolean | undefined
}

export type TranslationArgs = Record<string, string | number | boolean | null | undefined>

export interface NumberFormatOptions {
    style?: string | undefined
    [key: string]: unknown
}

export interface EventSource<TArgs extends unknown[] = []> {
    Connect(listener: (...args: TArgs) => unknown): unknown
}

export interface Signal extends EventSource<[]> {
    Fire(): void
}

export interface I18nService {
    Changed: EventSource<[]>
    T(key: string | number, args?: TranslationArgs): string
    Number(value: number, options?: NumberFormatOptions): string
    Date(value: number | null | undefined, style?: string): string
}

export interface ThemeService {
    Changed: EventSource<[]>
    IsDark(): boolean
    Resolve(token: string): string
}

export interface PopoverSpec {
    id: string
    anchorKey?: string | undefined
    triggerKey?: string | undefined
    side?: string | undefined
    align?: string | undefined
    gap?: number | undefined
    data?: { name?: string | undefined } | undefined
    [key: string]: unknown
}

export interface PopoverService {
    IsOpen(id: string): boolean
    Open(spec: PopoverSpec): void
    Toggle(spec: PopoverSpec): void
    Close(): void
}

export interface SystemService {
    Now(): number
}

export interface RoutedSession {
    directory?: string | undefined
    serverId?: string | undefined
}

export interface SessionsService {
    Routed(): RoutedSession | null | undefined
    RoutedChanged: EventSource<[RoutedSession | null | undefined]>
}

export interface TabInfo {
    active?: boolean | undefined
    kind?: string | undefined
    server?: string | undefined
    directory?: string | undefined
}

export interface TabsService {
    List(): TabInfo[]
    Changed: EventSource<[]>
}

export interface ServerEventData {
    sessionID?: string | undefined
    model?: { providerID?: string | undefined } | null | undefined
    [key: string]: unknown
}

export interface ServerEvent {
    type?: string | undefined
    serverId?: string | undefined
    data?: ServerEventData | null | undefined
    [key: string]: unknown
}

export interface HttpResponse {
    ok: boolean
    status?: number | undefined
    json?: unknown
}

export interface RequestOptions {
    server?: string | undefined
    timeout?: number | undefined
}

export interface ServerService {
    OnEvent(prefix: string, options?: { server?: string | undefined }): EventSource<[ServerEvent]>
    RequestAsync(method: string, path: string, body: unknown, options?: RequestOptions): Promise<HttpResponse>
    EncodeUri(value: string): string
}

export interface ServerEntry {
    key: string
    isLocal?: boolean | undefined
}

export interface ServersService {
    List(): ServerEntry[]
}

export interface StoreValue<T> {
    Get(): T
    Set(value: T): void
    Changed: EventSource<[T]>
}

export interface StoreService {
    Value<T>(name: string, defaults: T): StoreValue<T>
}

export interface ToastService {
    Show(options: { title: string; description?: string }): void
}

export interface ProcessRunOptions {
    program: string
    args: string[]
    cwd?: string | undefined
    timeout?: number | undefined
    stdin?: string | undefined
    keepStdin?: boolean | undefined
    [key: string]: unknown
}

export interface ProcessResult {
    ok: boolean
    stdout: string
    [key: string]: unknown
}

export interface ProcessChild {
    Output: EventSource<[string, string]>
    Write(data: string): void
    Kill(): void
    WaitAsync(): Promise<{ timedOut?: boolean | undefined }>
}

export interface ProcessService {
    RunAsync(options: ProcessRunOptions): Promise<ProcessResult>
    Spawn(options: ProcessRunOptions): ProcessChild
}

export interface WorkspaceEntry {
    name: string
    isDir: boolean
}

export interface WorkspaceService {
    ListDirAsync(directory: string): Promise<WorkspaceEntry[]>
    StatAsync(path: string): Promise<{ exists: boolean }>
}

export interface HttpRequest {
    url: string
    timeout?: number | undefined
    headers?: Record<string, string> | undefined
    [key: string]: unknown
}

export interface HttpService {
    FetchAsync(options: HttpRequest): Promise<HttpResponse>
}

export interface Services {
    Theme: ThemeService
    Popover: PopoverService
    System: SystemService
    Sessions: SessionsService
    Tabs: TabsService
    Server: ServerService
    Servers: ServersService
    Store: StoreService
    I18n: I18nService
    Toast: ToastService
    Process: ProcessService
    Workspace: WorkspaceService
    Http: HttpService
}

export type UiNode = unknown
export type UiProps = Record<string, unknown>

export interface Ui {
    text(content: string, props?: UiProps): UiNode
    image(props: UiProps, fallback?: UiNode): UiNode
    icon(name: string, props?: UiProps): UiNode
    iconButton(props: UiProps): UiNode
    button(props: UiProps): UiNode
    switch(props: UiProps): UiNode
    select(props: UiProps): UiNode
    row(props: UiProps, children?: unknown): UiNode
    col(props: UiProps, children?: unknown): UiNode
    box(props: UiProps): UiNode
}

export interface SlotRenderProps {
    width?: number | undefined
    server?: string | undefined
    [key: string]: unknown
}

export interface SlotDefinition {
    id: string
    at: string
    render(view: unknown, props: SlotRenderProps): UiNode | null
}

export interface PopoverRenderProps {
    data?: { name?: string | undefined } | undefined
    [key: string]: unknown
}

export interface PopoverDefinition {
    id: string
    width: number
    render(view: unknown, props: PopoverRenderProps): UiNode | null
}

export interface AppContext {
    GetService<K extends keyof Services>(name: K): Services[K]
    CreateSignal(): Signal
    FocusChanged: EventSource<[boolean]>
    AddSlot(slot: SlotDefinition): void
    AddPopover(popover: PopoverDefinition): void
}

export interface TaskService {
    defer(callback: () => unknown): void
    spawn(callback: () => unknown): void
    delay(seconds: number, callback: () => void): unknown
}

export interface BottomBarOptions {
    ctx: AppContext
    ui: Ui
    task: TaskService
    open(id: string): void
}

export interface ToolModule {
    id: string
    title(): string
    render(): UiNode
}

export interface SettingsOptions {
    ui: Ui
    t(key: string | number, args?: TranslationArgs): string
    i18n: I18nService
    pct(n: number): string
    accounts: readonly Account[]
    store: StoreValue<Preferences>
    defaults: Preferences
}
