import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  BeforeAgentStartEvent,
  BeforeAgentStartEventResult,
  ExtensionAPI,
  ExtensionContext,
  ToolResultEvent,
  ToolResultEventResult,
} from "@earendil-works/pi-coding-agent";

const SKILL_FILE = fileURLToPath(new URL("../skills/writing-commit-messages/SKILL.md", import.meta.url));
const SKILL_FILE_REAL_PATH = realpathSync(SKILL_FILE);
const OVERLAY_RELATIVE_PATH = path.join(".claude", "hook-contexts", "writing-commit-messages.md");
// How pi opens the user message that `/skill:writing-commit-messages` expands into; group 1 is the
// skill file pi loaded.
const SKILL_BLOCK_START = /^<skill name="writing-commit-messages" location="([^"]+)">\n/;
const OVERLAY_MESSAGE_TYPE = "commit-message-writer-overlay";
const UNICODE_SPACES = /[\u{A0}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/gu;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

/**
Shows a warning in pi's UI, or writes it to stderr when pi runs without one (print and JSON modes).
*/
function warn(ctx: ExtensionContext, message: string): void {
  if (ctx.hasUI) {
    ctx.ui.notify(message, "warning");
    return;
  }
  process.stderr.write(`${message}\n`);
}

/**
Resolves a `read` tool path the way pi's read tool does: Unicode spaces become plain spaces, a
leading `@` is dropped, `~` names the home directory, a `file://` URL names its file, and a relative
path resolves against `cwd`.
*/
function resolveReadPath(input: string, cwd: string): string {
  const spaced = input.replaceAll(UNICODE_SPACES, " ");
  let normalized = spaced.startsWith("@") ? spaced.slice(1) : spaced;
  if (normalized === "~") {
    normalized = homedir();
  } else if (normalized.startsWith("~/")) {
    normalized = path.join(homedir(), normalized.slice(2));
  } else if (normalized.startsWith("file://")) {
    normalized = fileURLToPath(normalized);
  }
  return path.resolve(cwd, normalized);
}

function isOwnSkillFile(file: string): boolean {
  if (file === SKILL_FILE) {
    return true;
  }
  try {
    return realpathSync(file) === SKILL_FILE_REAL_PATH;
  } catch {
    // pi read the file, so a path that does not canonicalize names a variant pi resolved itself,
    // such as a Unicode-normalized name. This package's SKILL.md always canonicalizes.
    return false;
  }
}

/**
True for a read that starts at the first line. pi's read tool starts there for an absent or null
offset and for any offset up to 1.
*/
function isReadFromTop(offset: unknown): boolean {
  return offset === undefined || offset === null || (typeof offset === "number" && offset <= 1);
}

function failureText(file: string, error: unknown): string {
  return `commit-message-writer: the project overlay ${file} could not be read: ${errorMessage(error)}`;
}

/**
An overlay path that exists but cannot be used. The message names the path and the reason.
*/
class OverlayError extends Error {
  constructor(file: string, cause: unknown) {
    super(failureText(file, cause), { cause });
    this.name = "OverlayError";
  }
}

function doesPathExist(file: string): boolean {
  try {
    return lstatSync(file, { throwIfNoEntry: false }) !== undefined;
  } catch (error) {
    // ENOTDIR: a path component, such as a regular file named `.claude`, is not a directory.
    if (hasErrorCode(error, "ENOTDIR")) {
      return false;
    }
    throw new OverlayError(file, error);
  }
}

/**
Returns the first overlay path that exists in `cwd` or one of its parents, or `undefined` when there
is none. The search ends at the first directory that contains `.git`, the project root, or at the
filesystem root.
*/
function findOverlayFile(cwd: string): string | undefined {
  let directory = path.resolve(cwd);
  for (;;) {
    const candidate = path.join(directory, OVERLAY_RELATIVE_PATH);
    if (doesPathExist(candidate)) {
      return candidate;
    }
    const parent = path.dirname(directory);
    if (parent === directory || doesPathExist(path.join(directory, ".git"))) {
      return undefined;
    }
    directory = parent;
  }
}

/**
Returns the overlay text, or `undefined` when the project has no overlay file or the file holds only
whitespace. Throws when the path holds something other than a readable regular file, including a
link to a missing target.
*/
function readOverlay(file: string): string | undefined {
  let fd: number;
  try {
    // O_NONBLOCK keeps a FIFO at the path from blocking the open; the fstat check below refuses it.
    fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
  } catch (error) {
    if (!hasErrorCode(error, "ENOENT")) {
      throw error;
    }
    if (lstatSync(file, { throwIfNoEntry: false }) === undefined) {
      return undefined;
    }
    throw new Error("it is a symbolic link whose target does not exist", { cause: error });
  }
  try {
    if (!fstatSync(fd).isFile()) {
      throw new Error("it is not a regular file");
    }
    const overlay = readFileSync(fd, "utf8");
    return overlay.trim() === "" ? undefined : overlay;
  } finally {
    closeSync(fd);
  }
}

/**
Returns the project's overlay text, or `undefined` when there is no overlay file or it holds only
whitespace. Throws an `OverlayError` naming the path for any other failure.
*/
function loadOverlay(cwd: string): string | undefined {
  const file = findOverlayFile(cwd);
  if (file === undefined) {
    return undefined;
  }
  try {
    return readOverlay(file);
  } catch (error) {
    throw new OverlayError(file, error);
  }
}

/**
Appends the overlay to a read of this package's writing-commit-messages SKILL.md.
*/
function onToolResult(event: ToolResultEvent, ctx: ExtensionContext): ToolResultEventResult | undefined {
  if (
    event.toolName !== "read" ||
    event.isError ||
    typeof event.input.path !== "string" ||
    !isReadFromTop(event.input.offset) ||
    !isOwnSkillFile(resolveReadPath(event.input.path, ctx.cwd))
  ) {
    return undefined;
  }
  // pi logs and drops a handler's exception and keeps the original result, so a failure becomes an
  // error result here instead.
  try {
    const overlay = loadOverlay(ctx.cwd);
    // Returning content alone would make pi drop the read tool's structured content.
    return overlay === undefined
      ? undefined
      : { content: [...event.content, { text: overlay, type: "text" }], structuredContent: event.structuredContent };
  } catch (error) {
    if (!(error instanceof OverlayError)) {
      throw error;
    }
    warn(ctx, error.message);
    return {
      content: [...event.content, { text: error.message, type: "text" }],
      isError: true,
      structuredContent: event.structuredContent,
    };
  }
}

/**
Adds the overlay as a hidden message to a prompt that `/skill:writing-commit-messages` expanded from
this package's skill. An unusable overlay becomes a hidden message naming the path and the reason.
*/
function onBeforeAgentStart(event: BeforeAgentStartEvent, ctx: ExtensionContext): BeforeAgentStartEventResult | undefined {
  if (event.messageType !== "user") {
    return undefined;
  }
  const location = SKILL_BLOCK_START.exec(event.prompt)?.[1];
  if (location === undefined || !isOwnSkillFile(location)) {
    return undefined;
  }
  try {
    const overlay = loadOverlay(ctx.cwd);
    return overlay === undefined ? undefined : { message: { content: overlay, customType: OVERLAY_MESSAGE_TYPE, display: false } };
  } catch (error) {
    if (!(error instanceof OverlayError)) {
      throw error;
    }
    warn(ctx, error.message);
    return { message: { content: error.message, customType: OVERLAY_MESSAGE_TYPE, display: false } };
  }
}

export default function commitMessageWriter(pi: ExtensionAPI): void {
  pi.on("tool_result", onToolResult);
  pi.on("before_agent_start", onBeforeAgentStart);
}
