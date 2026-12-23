import path from "node:path";

export type OpenerSource = {
  kind: "host" | "thread-storage" | "workspace";
  threadId: string | null;
  environmentId: string | null;
  projectId: string | null;
  hostId?: string | null;
};

/** Narrow subset of `bb.sdk` needed to resolve fileOpener sources. */
export type LocateSdk = {
  threads: {
    get(args: { threadId: string }): Promise<{ environmentId?: string | null }>;
    storageLocation(args: { threadId: string }): Promise<{ hostId: string; storageRootPath: string }>;
  };
  environments: {
    get(args: { environmentId: string }): Promise<{ hostId?: string | null; path?: string | null }>;
  };
  projects: {
    get(args: { projectId: string }): Promise<{
      sources: { hostId: string; path: string; isDefault: boolean }[];
    }>;
  };
  system: { config(): Promise<{ primaryHostId?: string | null }> };
  hosts?: {
    pathsExist(args: { hostId: string; paths: string[] }): Promise<{ existence: Record<string, boolean> }>;
  };
};

export type ResolvedLocation = {
  hostId: string | null;
  absPath: string;
};

function cleanRelative(input: string): string {
  if (/[\u0000-\u001f]/.test(input)) {
    throw new Error("Invalid file path.");
  }
  return input;
}

/** Joins `relative` under `root`, refusing lexical escape. */
function within(root: string, relative: string): string {
  const absolute = path.resolve(root, relative);
  const rel = path.relative(root, absolute);
  if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new Error(`Path leaves the folder: ${relative}`);
  }
  return absolute;
}

async function environmentRoot(sdk: LocateSdk, environmentId: string) {
  const env = await sdk.environments.get({ environmentId });
  if (!env.hostId || !env.path) {
    throw new Error("The file's environment is unavailable: unknown machine or folder.");
  }
  return { hostId: env.hostId, root: env.path };
}

async function threadRoot(sdk: LocateSdk, threadId: string) {
  const thread = await sdk.threads.get({ threadId });
  if (!thread.environmentId) {
    throw new Error("The thread has no environment; the file's machine is unknown.");
  }
  return environmentRoot(sdk, thread.environmentId);
}

async function preferRepoRoot(
  sdk: LocateSdk,
  hostId: string,
  root: string,
  target: string,
  primary: string,
): Promise<string> {
  if (!sdk.hosts) return primary;
  const ancestors: string[] = [];
  for (let dir = path.dirname(root); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    ancestors.push(dir);
  }
  if (ancestors.length === 0) return primary;
  const probes = [primary, ...ancestors.map((dir) => path.join(dir, ".git"))];
  const { existence } = await sdk.hosts
    .pathsExist({ hostId, paths: probes })
    .catch(() => ({ existence: {} as Record<string, boolean> }));
  if (existence[primary] !== false) return primary;
  const repo = ancestors.find((dir) => existence[path.join(dir, ".git")]);
  if (!repo) return primary;
  const candidate = within(repo, target);
  const check = await sdk.hosts.pathsExist({ hostId, paths: [candidate] }).catch(() => null);
  return check?.existence[candidate] ? candidate : primary;
}

/**
 * Resolves a fileOpener source and path to a concrete absolute path on the
 * machine running BB. The Craft CLI runs locally, so remote-host paths are
 * rejected explicitly instead of being read from the wrong machine.
 */
export async function locateDocument(
  sdk: LocateSdk | undefined,
  source: OpenerSource | undefined,
  rawPath: string,
): Promise<ResolvedLocation> {
  const target = cleanRelative(rawPath.trim());
  if (!target) {
    throw new Error("Document path is empty.");
  }

  if (!source) {
    if (!path.isAbsolute(target)) {
      throw new Error(`Document path must be absolute: ${rawPath}`);
    }
    return { hostId: null, absPath: path.normalize(target) };
  }

  if (!sdk) {
    throw new Error("BB SDK is unavailable; cannot resolve the document location.");
  }

  let hostId: string | null = source.hostId ?? null;
  let absPath: string;

  switch (source.kind) {
    case "thread-storage": {
      if (!source.threadId) {
        throw new Error("A thread is required for a thread-storage file.");
      }
      const storage = await sdk.threads.storageLocation({ threadId: source.threadId });
      hostId ??= storage.hostId;
      absPath = within(storage.storageRootPath, target);
      break;
    }
    case "workspace": {
      let resolved: { hostId: string; root: string } | null = null;
      if (source.environmentId) {
        resolved = await environmentRoot(sdk, source.environmentId);
      } else if (source.threadId) {
        resolved = await threadRoot(sdk, source.threadId);
      } else if (source.projectId) {
        const project = await sdk.projects.get({ projectId: source.projectId });
        const match = source.hostId
          ? project.sources.find((s) => s.hostId === source.hostId)
          : project.sources.find((s) => s.isDefault) ?? project.sources[0];
        if (match) resolved = { hostId: match.hostId, root: match.path };
      }
      if (!resolved) {
        throw new Error("Couldn't determine the project folder for the file.");
      }
      hostId ??= resolved.hostId;
      absPath = path.isAbsolute(target)
        ? path.normalize(target)
        : await preferRepoRoot(sdk, hostId, resolved.root, target, within(resolved.root, target));
      break;
    }
    case "host": {
      if (!path.isAbsolute(target)) {
        throw new Error(`Expected an absolute path: ${target}`);
      }
      if (!hostId) {
        if (source.environmentId) {
          hostId = (await environmentRoot(sdk, source.environmentId)).hostId;
        } else if (source.threadId) {
          hostId = (await threadRoot(sdk, source.threadId)).hostId;
        } else {
          hostId = (await sdk.system.config()).primaryHostId ?? null;
        }
      }
      absPath = path.normalize(target);
      break;
    }
  }

  const primaryHostId = (await sdk.system.config()).primaryHostId ?? null;
  if (hostId && primaryHostId && hostId !== primaryHostId) {
    throw new Error(
      "Craft Bridge can only open files on the machine running BB; this file belongs to another host.",
    );
  }

  return { hostId: hostId ?? primaryHostId, absPath };
}
