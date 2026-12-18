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

const SKILL_NAME = "writing-commit-messages";
const SKILL_FILE = fileURLToPath(new URL(`../skills/${SKILL_NAME}/SKILL.md`, import.meta.url));
const SKILL_FILE_REAL_PATH = realpathSync(SKILL_FILE);
// Precedence order: the first root that holds the overlay wins.
const OVERLAY_ROOTS = [".agents", ".pi", ".claude"] as const;
const OVERLAY_SUBPATH = path.join("extensions", "commit-message-writer", "writing-commit-messages.md");
// How pi opens the user message that `/skill:writing-commit-messages` expands into, for example
// `<skill name="writing-commit-messages" location="/abs/SKILL.md">`; group 1 is the skill file pi loaded.
const SKILL_BLOCK_START = new RegExp(`^<skill name="${SKILL_NAME}" location="([^"]+)">\n`);
const OVERLAY_MESSAGE_TYPE = "commit-message-writer-overlay";
// The spaces pi's read tool turns into plain spaces, for example U+00A0 and U+202F.
const UNICODE_SPACES = /[\u{A0}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/gu;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

// hasUI is false in print and JSON modes, where only stderr reaches the user.
function warn(ctx: ExtensionContext, message: string): void {
  if (ctx.hasUI) {
    ctx.ui.notify(message, "warning");
    return;
  }
  process.stderr.write(`${message}\n`);
}

// Mirrors how pi's read tool resolves its path, so a read of SKILL.md is recognized in every form pi accepts.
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

// pi's read tool starts at the first line for an absent or null offset and for any offset up to 1.
function isReadFromTop(offset: unknown): boolean {
  return offset === undefined || offset === null || (typeof offset === "number" && offset <= 1);
}

function failureText(file: string, error: unknown): string {
  return `commit-message-writer: the project overlay ${file} could not be read: ${errorMessage(error)}`;
}

function overlayFailureMessage(error: unknown): string {
  return error instanceof OverlayError
    ? error.message
    : `commit-message-writer: the project overlay could not be loaded: ${errorMessage(error)}`;
}

// A failure to check or read an overlay path. The message names the path and the reason.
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

// Only the nearest directory that holds any overlay counts, so a project's overlay hides one further up.
// The search stops at the project root, the first directory that contains `.git`.
function findOverlayFiles(cwd: string): string[] {
  let directory = path.resolve(cwd);
  for (;;) {
    const found = OVERLAY_ROOTS.map((root) => path.join(directory, root, OVERLAY_SUBPATH)).filter((candidate) =>
      doesPathExist(candidate),
    );
    if (found.length > 0) {
      return found;
    }
    const parent = path.dirname(directory);
    if (parent === directory || doesPathExist(path.join(directory, ".git"))) {
      return [];
    }
    directory = parent;
  }
}

// An overlay that holds only whitespace counts as absent. Anything other than a readable regular file
// throws, including a link to a missing target.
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

function loadOverlay(ctx: ExtensionContext): string | undefined {
  const [file, ...ignored] = findOverlayFiles(ctx.cwd);
  if (file === undefined) {
    return undefined;
  }
  // The other overlays are never merged; the warning tells the user they have no effect.
  if (ignored.length > 0) {
    warn(
      ctx,
      `commit-message-writer: project overlays found at ${[file, ...ignored].join(", ")}; using ${file}. Remove the others.`,
    );
  }
  try {
    return readOverlay(file);
  } catch (error) {
    throw new OverlayError(file, error);
  }
}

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
  // pi logs and drops a handler's exception and keeps the original result, so every failure becomes
  // an error result here instead.
  let overlay: string | undefined;
  try {
    overlay = loadOverlay(ctx);
  } catch (error) {
    const message = overlayFailureMessage(error);
    warn(ctx, message);
    return {
      content: [...event.content, { text: message, type: "text" }],
      isError: true,
      structuredContent: event.structuredContent,
    };
  }
  // Returning content alone would make pi drop the read tool's structured content.
  return overlay === undefined
    ? undefined
    : { content: [...event.content, { text: overlay, type: "text" }], structuredContent: event.structuredContent };
}

function onBeforeAgentStart(event: BeforeAgentStartEvent, ctx: ExtensionContext): BeforeAgentStartEventResult | undefined {
  if (event.messageType !== "user") {
    return undefined;
  }
  const location = SKILL_BLOCK_START.exec(event.prompt)?.[1];
  if (location === undefined || !isOwnSkillFile(location)) {
    return undefined;
  }
  let overlay: string | undefined;
  try {
    overlay = loadOverlay(ctx);
  } catch (error) {
    const message = overlayFailureMessage(error);
    warn(ctx, message);
    return { message: { content: message, customType: OVERLAY_MESSAGE_TYPE, display: false } };
  }
  return overlay === undefined ? undefined : { message: { content: overlay, customType: OVERLAY_MESSAGE_TYPE, display: false } };
}

export default function commitMessageWriter(pi: ExtensionAPI): void {
  pi.on("tool_result", onToolResult);
  pi.on("before_agent_start", onBeforeAgentStart);
}
