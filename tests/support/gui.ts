import * as fs from "node:fs";
import { createRequire } from "node:module";
import * as path from "node:path";
import type {
    ProcessRunner,
    RequestOptions,
    ServerResponse,
    WorkspaceService
} from "./contracts";

export const repositoryRoot = process.cwd();

const requireFromHere = createRequire(__filename);

export function loadRepositoryModule<T>(relativePath: string): T {
    return requireFromHere(path.join(repositoryRoot, relativePath)) as T;
}

export type LocaleCatalog = Record<string, string>;

export function readLocaleFile(fileName: string): LocaleCatalog {
    const file = path.join(repositoryRoot, "gui", "locales", fileName);
    const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
    return parsed as LocaleCatalog;
}

export function readLocale(language: string): LocaleCatalog {
    return readLocaleFile(`${language}.json`);
}

export interface QuotaRow {
    label: string;
    used: number;
    reset: number | null;
}

export interface DurationI18n<T> {
    T(key: string, args?: Record<string, string>): T;
    Number(value: number): string;
}

export interface LimitsModule {
    codex(data: unknown): QuotaRow[];
    claude(data: unknown): QuotaRow[];
    go(data: unknown): QuotaRow[];
    duration<T>(minutes: number, i18n: DurationI18n<T>): T;
    color(value: number): string;
}

export interface ProviderQuotaApi {
    codex(): Promise<QuotaRow[]>;
    claude(): Promise<QuotaRow[]>;
    go(): Promise<QuotaRow[]>;
}

export interface ProvidersContext {
    GetService(name: string): unknown;
}

export type ProvidersFactory = (context: ProvidersContext) => ProviderQuotaApi;

export interface GitInfo {
    name: string;
    branch: string | null | undefined;
    commit?: string;
    commitSubject?: string;
    dirty: boolean | null;
    remote?: string | null;
}

export interface ServerGitClient {
    EncodeUri(value: string): string;
    RequestAsync(
        method: string,
        path: string,
        body: unknown,
        options: RequestOptions
    ): Promise<ServerResponse>;
}

export interface GitModule {
    localGit(process: ProcessRunner, directory: string, exactRoot?: boolean): Promise<GitInfo | null>;
    localRepositories(
        process: ProcessRunner,
        workspace: WorkspaceService,
        directory: string
    ): Promise<GitInfo[]>;
    serverGit(
        server: ServerGitClient,
        location: { serverId: string; directory: string }
    ): Promise<GitInfo | null>;
}
