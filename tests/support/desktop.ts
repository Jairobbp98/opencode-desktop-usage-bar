import * as fs from "node:fs";
import * as path from "node:path";
import assert = require("node:assert/strict");
import type {
    HttpService,
    Listener,
    MockChildProcess,
    ProcessService,
    RequestOptions,
    ServerEvent,
    ServerRequest,
    ServerResponse,
    SpawnRunner,
    WorkspaceService
} from "./contracts";
import { loadRepositoryModule, readLocale, repositoryRoot } from "./gui";

export interface Preferences {
    visible?: boolean;
    codex?: boolean;
    claude?: boolean;
    go?: boolean;
    bars?: boolean;
    remaining?: boolean;
    resets?: boolean;
    alerts?: boolean;
    interval?: number;
    threshold?: number;
    afterReply?: boolean;
}

export interface SessionRoute {
    serverId: string;
    directory: string;
}

export interface UiNode {
    type: string;
    args: unknown[];
}

export interface UiChangeEvent {
    checked?: boolean;
    value?: string;
}

export interface UiOption {
    value: string;
    label?: string;
}

export interface UiProps {
    key?: string;
    value?: string;
    checked?: boolean;
    onChange?: (event: UiChangeEvent) => void;
    onPress?: () => unknown;
    label?: string;
    icon?: string;
    disabled?: boolean;
    readOnly?: boolean;
    options?: UiOption[];
    fill?: string;
    opacity?: string | number;
    border?: string;
    maxW?: number | string;
}

export interface PopoverSpec {
    id: string;
    anchorKey?: string;
    triggerKey?: string;
    side?: string;
    align?: string;
    gap?: number;
    data?: { name?: string };
}

export interface Panel {
    id: string;
    width: number;
    render(view?: unknown, props?: PopoverSpec): UiNode | null;
}

export interface SettingsPage {
    id: string;
    title?: string;
    icon?: string;
    render(): UiNode;
}

export interface BottomBarSlot {
    id: string;
    at: string;
    render(view: unknown, props: { width: number; server: string }): UiNode | null;
}

export interface MockEditor {
    Changed: Listener<string>;
    Text(): string;
    SetText(text: string): void;
}

export interface WindowState {
    lang: string;
    dark: boolean;
    time: number;
    calls: number;
    saved?: Preferences;
    popover: PopoverSpec | null;
    opened?: string;
    text?: string;
    editor: MockEditor;
}

export interface WindowPanels {
    codex: Panel;
    claude: Panel;
    go: Panel;
    git: Panel;
    "git-details": Panel;
    [id: string]: Panel;
}

export interface WindowEvents {
    "session.step.started": Listener<ServerEvent>;
    "session.execution.": Listener<ServerEvent>;
}

export interface TestWindow {
    state: WindowState;
    events: WindowEvents;
    panels: WindowPanels;
    page: SettingsPage;
    bar(width?: number): UiNode;
    pending: Promise<unknown>[];
    runTimer(seconds: number): unknown;
    route(next: SessionRoute): unknown;
}

export interface TestWindowOptions {
    preferences?: Preferences;
    session?: SessionRoute | null;
    process?: ProcessService;
    workspace?: WorkspaceService;
    request?: ServerRequest;
    http?: HttpService;
}

export interface TaskService {
    defer(fn: () => unknown): unknown;
    spawn(fn: () => Promise<unknown>): void;
    delay(seconds: number, fn: () => unknown): { cancel(): void };
}

interface StoreHandle {
    Get(): Preferences;
    Changed: Listener<Preferences>;
    Set(value: Preferences): void;
}

interface DesktopServices {
    I18n: {
        Changed: Listener<unknown>;
        Number(value: number, options?: { style?: string }): string;
        Date(value: number | undefined, style?: string): string;
        T(key: string, args?: Record<string, string>): string;
    };
    Server: {
        OnEvent(prefix: string, options?: { server?: string }): Listener<ServerEvent>;
        RequestAsync(
            method: string,
            path: string,
            body: unknown,
            options: RequestOptions | undefined
        ): Promise<ServerResponse>;
    };
    Sessions: {
        Routed(): SessionRoute | null;
        Changed: Listener<unknown>;
        RoutedChanged: Listener<SessionRoute>;
    };
    Tabs: {
        List(): Array<{ active?: boolean; kind?: string; directory?: string; server?: string }>;
        Changed: Listener<unknown>;
    };
    Servers: {
        List(): Array<{ key: string; isLocal: boolean }>;
    };
    Process: ProcessService | undefined;
    Workspace: WorkspaceService | undefined;
    Http: HttpService | undefined;
    Store: {
        Value(key: string, defaults: Preferences): StoreHandle;
    };
    System: {
        Now(): number;
    };
    Theme: {
        IsDark(): boolean;
        Changed: Listener<unknown>;
        Resolve(token: string): string;
    };
    Popover: {
        IsOpen(id: string): boolean;
        Open(spec: PopoverSpec): void;
        Toggle(spec: PopoverSpec): void;
        Close(): void;
    };
    Layout: {
        OpenSettings(id: string): void;
    };
}

interface PluginContext {
    GetService(key: string): unknown;
    CreateSignal(): Listener<unknown>;
    FocusChanged: Listener<unknown>;
    CreateEditor(initial: string): MockEditor;
    AddSlot(slot: BottomBarSlot): void;
    AddSettingsPage(page: SettingsPage): void;
    AddPopover(panel: Panel): void;
}

type PluginExecutor = (
    module: { exports: unknown },
    load: (name: string) => unknown,
    task: TaskService
) => void;

function withListener<T>(): Listener<T> {
    let listener: ((value: T) => unknown) | undefined;
    return {
        Connect(fn) {
            listener = fn;
        },
        Fire(value) {
            return listener?.(value);
        }
    };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

export function isUiNode(value: unknown): value is UiNode {
    return isRecord(value) && typeof value.type === "string" && Array.isArray(value.args);
}

export function propsOf(node: UiNode): UiProps {
    const props = node.args[0];
    if (!isRecord(props)) throw new Error("UI node has no props object");
    return props as UiProps;
}

export function childrenOf(node: UiNode): unknown[] {
    const children = node.args[1];
    if (!Array.isArray(children)) throw new Error("UI node has no children");
    return children;
}

export function requireNode(value: unknown): UiNode {
    if (!isUiNode(value)) throw new Error("Expected UI node");
    return value;
}

export function control(node: unknown, key: string): UiProps | undefined {
    if (Array.isArray(node)) {
        for (const child of node) {
            const found = control(child, key);
            if (found) return found;
        }
        return undefined;
    }
    if (!isUiNode(node)) return undefined;
    const first = node.args[0];
    if (isRecord(first) && first.key === key) return first as UiProps;
    return control(node.args, key);
}

export interface CodexAccount {
    type: string;
    planType?: string;
}

export interface CodexProcessMock extends SpawnRunner {
    stopped(): boolean;
}

export function codexProcess(account: CodexAccount | null): CodexProcessMock {
    let output: ((stream: string, chunk: string) => void) | undefined;
    let stopped = false;
    const emit = (stream: string, chunk: string): void => {
        if (!output) throw new Error("Output listener not connected");
        output(stream, chunk);
    };
    const child: MockChildProcess = {
        Output: {
            Connect(listener) {
                output = listener;
            }
        },
        Kill() {
            stopped = true;
        },
        Write(message) {
            if (message.includes("account/read")) {
                assert.match(message, /"refreshToken":false/);
                emit("stdout", JSON.stringify({ id: 2, result: { account } }) + "\n");
                return;
            }
            assert.equal(account?.type, "chatgpt");
            assert.notEqual(account?.planType, "free");
            assert.match(message, /account\/rateLimits\/read/);
            emit("stdout", '{"id":3,"result":');
            emit("stdout", '{"rateLimits":{"primary":{"usedPercent":21}}}}\n');
        },
        async WaitAsync() {
            emit("stdout", '{"id":1,"result":{}}\n');
            return {};
        }
    };
    return {
        Spawn: () => child,
        stopped: () => stopped
    };
}

export function testWindow(input: TestWindowOptions = {}): TestWindow {
    const {
        preferences = {},
        session: initialSession = null,
        process: processService,
        workspace,
        request,
        http
    } = input;
    let session = initialSession;
    const signal: Listener<unknown> = { Connect() {}, Fire() {} };
    const state = createState();
    const storeChanged = withListener<Preferences>();
    const routedChanged = withListener<SessionRoute>();
    const events: WindowEvents = {
        "session.step.started": withListener<ServerEvent>(),
        "session.execution.": withListener<ServerEvent>()
    };
    const pending: Promise<unknown>[] = [];
    const panels: Record<string, Panel> = {};
    const timers = new Map<number, () => unknown>();
    const slots: BottomBarSlot[] = [];

    const services: DesktopServices = {
        I18n: {
            Changed: signal,
            Number: (value, options) => options ? `${Math.round(value * 100)}%` : String(value),
            Date: () => "16:20",
            T(key, args = {}) {
                const template = readLocale(state.lang)[key] ?? readLocale("en")[key];
                if (template === undefined) throw new Error(`Missing locale key: ${key}`);
                return template.replace(/\{\{(\w+)\}\}/g, (_match: string, name: string) => String(args[name]));
            }
        },
        Server: {
            OnEvent(prefix) {
                if (prefix === "session.step.started" || prefix === "session.execution.") return events[prefix];
                return withListener<ServerEvent>();
            },
            async RequestAsync(method, requestPath, body, options) {
                state.calls++;
                return request ? await request(method, requestPath, body, options) :
                    { ok: true, json: { data: { go: { weekly: { percent: 41, resetsAt: 7200000 } } } } };
            }
        },
        Sessions: {
            Routed: () => session,
            Changed: signal,
            RoutedChanged: routedChanged
        },
        Tabs: {
            List: () => [],
            Changed: signal
        },
        Servers: {
            List: () => []
        },
        Process: processService,
        Workspace: workspace,
        Http: http,
        Store: {
            Value: () => ({
                Get: (): Preferences => state.saved ?? { codex: false, claude: false, ...preferences },
                Changed: storeChanged,
                Set: (value: Preferences) => {
                    state.saved = value;
                    storeChanged.Fire(value);
                }
            })
        },
        System: {
            Now: () => state.time
        },
        Theme: {
            IsDark: () => state.dark,
            Changed: signal,
            Resolve: () => state.dark ? "#24242ACC" : "#F6F6F9CC"
        },
        Popover: {
            IsOpen: id => state.popover?.id === id,
            Open: spec => {
                state.popover = spec;
            },
            Toggle: spec => {
                state.popover = state.popover?.id === spec.id ? null : spec;
            },
            Close: () => {
                state.popover = null;
            }
        },
        Layout: {
            OpenSettings: id => {
                state.opened = id;
            }
        }
    };

    type UiFactory = (...args: unknown[]) => UiNode;
    const ui = new Proxy<Record<string, UiFactory>>({}, {
        get: (_target, type) => (...args: unknown[]): UiNode => ({ type: String(type), args })
    });

    let page: SettingsPage | undefined;
    const pluginModule: { exports: unknown } = { exports: undefined };
    const load = (name: string): unknown => {
        if (name === "@opencode/plugin") return { defineWindow: (fn: unknown) => fn };
        if (name === "@opencode/ui") return ui;
        if (name.startsWith("./")) return loadRepositoryModule(`gui/${name.slice(2)}`);
        throw new Error(`Unexpected module request: ${name}`);
    };
    const task: TaskService = {
        defer(fn) {
            return fn();
        },
        spawn(fn) {
            pending.push(fn());
        },
        delay(seconds, fn) {
            assert.ok(!timers.has(seconds), `duplicate timer for ${seconds}s`);
            timers.set(seconds, fn);
            return {
                cancel: () => {
                    timers.delete(seconds);
                }
            };
        }
    };

    const source = fs.readFileSync(path.join(repositoryRoot, "gui", "init.js"), "utf8");
    const executePlugin = Function("module", "require", "task", source) as unknown as PluginExecutor;
    executePlugin(pluginModule, load, task);

    const initialize = pluginModule.exports as unknown as (ctx: PluginContext) => void;
    initialize({
        GetService: key => (services as unknown as Record<string, unknown>)[key],
        CreateSignal: () => signal,
        FocusChanged: signal,
        CreateEditor: () => state.editor,
        AddSlot: slot => {
            slots.push(slot);
        },
        AddSettingsPage: registeredPage => {
            page = registeredPage;
        },
        AddPopover: panel => {
            panels[panel.id] = panel;
        }
    });

    const registeredPage = page;
    if (!registeredPage) throw new Error("Plugin did not register a settings page");

    return {
        state,
        events,
        panels: panels as WindowPanels,
        page: registeredPage,
        bar(width = 600) {
            const slot = slots[0];
            if (!slot) throw new Error("Plugin did not register the bottom bar slot");
            const rendered = slot.render({}, { width, server: "workspace-server" });
            if (!rendered) throw new Error("Bottom bar is hidden");
            return rendered;
        },
        pending,
        runTimer(seconds) {
            const fn = timers.get(seconds);
            timers.delete(seconds);
            return fn?.();
        },
        route(next) {
            session = next;
            return routedChanged.Fire(next);
        }
    };
}

function createState(): WindowState {
    let state: WindowState;
    const editor: MockEditor = {
        Changed: withListener<string>(),
        Text: () => state.text ?? "",
        SetText(text) {
            state.text = text;
            editor.Changed.Fire(text);
        }
    };
    state = {
        lang: "es",
        dark: true,
        time: 0,
        calls: 0,
        popover: null,
        editor
    };
    return state;
}
