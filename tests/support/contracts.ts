export interface Listener<T = unknown> {
    Connect(listener: (value: T) => unknown): void;
    Fire(value: T): unknown;
}

export interface ProcessRunRequest {
    program: string;
    args: string[];
    cwd?: string;
    timeout?: number;
    stdin?: string;
    keepStdin?: boolean;
}

export interface ProcessRunResult {
    ok: boolean;
    stdout?: string | undefined;
    stderr?: string | undefined;
    status?: number | null | undefined;
}

export interface ProcessRunner {
    RunAsync(request: ProcessRunRequest): Promise<ProcessRunResult>;
}

export interface SpawnRequest {
    program: string;
    args: string[];
    keepStdin?: boolean;
    timeout?: number;
    stdin?: string;
}

export interface ChildOutput {
    Connect(listener: (stream: string, chunk: string) => void): void;
}

export interface MockChildProcess {
    Output: ChildOutput;
    Kill(): void;
    Write(message: string): void;
    WaitAsync(): Promise<{ timedOut?: boolean }>;
}

export interface SpawnRunner {
    Spawn(request: SpawnRequest): MockChildProcess;
}

export interface ProcessService {
    RunAsync?(request: ProcessRunRequest): Promise<ProcessRunResult>;
    Spawn?(request: SpawnRequest): MockChildProcess;
}

export interface WorkspaceEntry {
    name: string;
    isDir: boolean;
}

export interface WorkspaceStat {
    exists: boolean;
    isDir?: boolean;
}

export interface WorkspaceService {
    ListDirAsync(directory: string): Promise<WorkspaceEntry[]>;
    StatAsync(path: string): Promise<WorkspaceStat>;
}

export interface ServerResponse {
    ok: boolean;
    json?: unknown;
    status?: number;
}

export interface RequestOptions {
    timeout?: number;
    server?: string;
}

export type ServerRequest = (
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions | undefined
) => ServerResponse | Promise<ServerResponse>;

export interface HttpRequest {
    url: string;
    timeout: number;
    headers: Record<string, string>;
}

export interface HttpService {
    FetchAsync(request: HttpRequest): Promise<ServerResponse>;
}

export interface ServerEvent {
    type: string;
    serverId: string;
    data?: {
        sessionID?: string;
        model?: { providerID?: string };
    };
}
