// Hand-written ambient declarations for the slice of Node.js globals and
// built-in modules this project actually imports. TypeScript is the only
// devDependency, so these stand in for @types/node rather than pulling it in.

declare module 'node:crypto' {
  interface Hash {
    update(data: string): Hash;
    digest(encoding: 'hex'): string;
  }
  export function createHash(algorithm: string): Hash;
}

declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function writeFileSync(path: string, data: string): void;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
}

declare module 'node:fs/promises' {
  export function readFile(path: string | URL): Promise<Buffer>;
}

declare module 'node:path' {
  export function dirname(path: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string;
  export function pathToFileURL(path: string): URL;
}

declare module 'node:http' {
  export interface IncomingMessage {
    url?: string;
    method?: string;
  }
  export interface ServerResponse {
    writeHead(status: number, headers?: Record<string, string | number>): void;
    end(body?: string | Buffer): void;
  }
  export interface Server {
    once(event: 'error', listener: (error: NodeJS.ErrnoException) => void): Server;
    listen(port: number, host: string, callback?: () => void): Server;
    address(): { port: number } | null;
    close(callback?: (err?: Error) => void): void;
  }
  export function createServer(
    handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>,
  ): Server;
}

declare namespace NodeJS {
  interface ErrnoException extends Error {
    code?: string;
  }
}

declare var process: {
  argv: string[];
  env: Record<string, string | undefined>;
  exitCode: number | undefined;
};

declare var console: {
  log(...args: unknown[]): void;
  error(...args: unknown[]): void;
};

declare class Buffer {
  static byteLength(input: string): number;
}

declare class URL {
  constructor(input: string, base?: string | URL);
  href: string;
  readonly pathname: string;
}

interface ImportMeta {
  url: string;
}
