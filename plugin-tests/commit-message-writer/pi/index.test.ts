import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createReadTool } from "@earendil-works/pi-coding-agent";
import commitMessageWriter from "../../../plugins/commit-message-writer/pi/index.ts";
import { type Handler, registerOnFakePi } from "./fake-pi.ts";
import { makeTemporaryDirectory } from "./temporary-directory.ts";

const PLUGINS_DIR = fileURLToPath(new URL("../../../plugins", import.meta.url));
const SKILL_DIR = path.join(PLUGINS_DIR, "commit-message-writer", "skills", "writing-commit-messages");
const SKILL_FILE = path.join(SKILL_DIR, "SKILL.md");
const SETUP_SKILL_FILE = path.join(
  PLUGINS_DIR,
  "commit-message-writer-extension-setup",
  "skills",
  "setting-up-commit-message-writer-extension",
  "SKILL.md",
);
const OVERLAY_SUBPATH = path.join("extensions", "commit-message-writer", "writing-commit-messages.md");
// The setup skill writes the overlay under .agents.
const OVERLAY_RELATIVE_PATH = path.join(".agents", OVERLAY_SUBPATH);
const OVERLAY = "## Post-Step-10\n\nMention the ticket number in the body.\n";

interface Notification {
  level: string;
  message: string;
}

interface FakeContext {
  ctx: { cwd: string; hasUI: boolean; ui: { notify: (message: string, level: string) => void } };
  notifications: Notification[];
}

function makeContext(cwd: string, hasUI = true): FakeContext {
  const notifications: Notification[] = [];
  return {
    ctx: {
      cwd,
      hasUI,
      ui: {
        notify: (message, level) => {
          notifications.push({ level, message });
        },
      },
    },
    notifications,
  };
}

function handler(name: string): Handler {
  const found = registerOnFakePi(commitMessageWriter).handlers.get(name);
  if (found === undefined) {
    throw new Error(`the extension registered no ${name} handler`);
  }
  return found;
}

/**
Creates a git project directory, with the overlay file holding `overlay` unless it is undefined.
*/
function makeProject(t: TestContext, overlay: string | undefined): string {
  const project = path.join(makeTemporaryDirectory(t), "project");
  mkdirSync(path.join(project, ".git"), { recursive: true });
  mkdirSync(path.dirname(path.join(project, OVERLAY_RELATIVE_PATH)), { recursive: true });
  if (overlay !== undefined) {
    writeFileSync(path.join(project, OVERLAY_RELATIVE_PATH), overlay);
  }
  return project;
}

interface ReadEvent {
  content: { text?: string; type: string }[];
  input: Record<string, unknown>;
  isError: boolean;
  structuredContent?: unknown;
  toolCallId: string;
  toolName: string;
  type: "tool_result";
}

/**
Runs pi's own read tool in `cwd` and returns the tool_result event pi fires for its result.
*/
async function readEvent(cwd: string, input: { offset?: null | number; path: string }): Promise<ReadEvent> {
  const result = await createReadTool(cwd).execute("call-1", input as { offset?: number; path: string });
  return {
    content: result.content,
    input,
    isError: false,
    structuredContent: (result as { structuredContent?: unknown }).structuredContent,
    toolCallId: "call-1",
    toolName: "read",
    type: "tool_result",
  };
}

function skillBlockPrompt(name: string, location: string): string {
  return `<skill name="${name}" location="${location}">\nReferences are relative to ${path.dirname(location)}.\n\nbody\n</skill>`;
}

function userPromptEvent(prompt: string): Record<string, unknown> {
  return { messageType: "user", prompt, systemPrompt: "", systemPromptOptions: {}, type: "before_agent_start" };
}

for (const { label, readPath } of [
  { label: "an absolute path", readPath: (_project: string): string => SKILL_FILE },
  { label: "a path relative to the working directory", readPath: (project: string): string => path.relative(project, SKILL_FILE) },
  { label: "an @-prefixed path", readPath: (_project: string): string => `@${SKILL_FILE}` },
  { label: "a file URL", readPath: (_project: string): string => pathToFileURL(SKILL_FILE).href },
]) {
  test(`a read of the writer's SKILL.md by ${label} gets the overlay appended to its result`, async (t) => {
    const project = makeProject(t, OVERLAY);
    const event = await readEvent(project, { path: readPath(project) });
    const { ctx, notifications } = makeContext(project);

    const result = await handler("tool_result")(event, ctx);

    assert.deepEqual(result, {
      content: [...event.content, { text: OVERLAY, type: "text" }],
      structuredContent: event.structuredContent,
    });
    assert.notEqual(event.structuredContent, undefined);
    assert.deepEqual(notifications, []);
  });
}

for (const { label, linkName, readPath } of [
  { label: "a symlinked directory", linkName: "skill-link", readPath: (link: string): string => path.join(link, "SKILL.md") },
  {
    label: "a path whose space is typed as a non-breaking space",
    linkName: "skill link",
    readPath: (link: string): string => path.join(link, "SKILL.md").replace("skill link", "skill\u{A0}link"),
  },
]) {
  test(`a read of the writer's SKILL.md through ${label} gets the overlay appended`, async (t) => {
    const project = makeProject(t, OVERLAY);
    const link = path.join(project, linkName);
    symlinkSync(SKILL_DIR, link);
    const event = await readEvent(project, { path: readPath(link) });
    const { ctx } = makeContext(project);

    const result = await handler("tool_result")(event, ctx);

    assert.deepEqual(result, {
      content: [...event.content, { text: OVERLAY, type: "text" }],
      structuredContent: event.structuredContent,
    });
  });
}

test("a read of the writer's SKILL.md by a ~ path gets the overlay appended", async (t) => {
  const project = makeProject(t, OVERLAY);
  const home = makeTemporaryDirectory(t);
  symlinkSync(SKILL_DIR, path.join(home, "skill-link"));
  // os.homedir(), which both pi's read tool and the extension call, reads HOME on POSIX.
  const originalHome = process.env.HOME;
  process.env.HOME = home;
  t.after(() => {
    if (originalHome === undefined) {
      delete process.env.HOME;
    } else {
      process.env.HOME = originalHome;
    }
  });
  const event = await readEvent(project, { path: "~/skill-link/SKILL.md" });
  const { ctx } = makeContext(project);

  const result = await handler("tool_result")(event, ctx);

  assert.deepEqual(result, {
    content: [...event.content, { text: OVERLAY, type: "text" }],
    structuredContent: event.structuredContent,
  });
});

// eslint-disable-next-line unicorn/no-null -- pi's read tool accepts a null offset and starts at the top
for (const offset of [null, 0, 1]) {
  test(`a read of the writer's SKILL.md with offset ${String(offset)} starts at the top and gets the overlay appended`, async (t) => {
    const project = makeProject(t, OVERLAY);
    const event = await readEvent(project, { offset, path: SKILL_FILE });
    const { ctx } = makeContext(project);

    const result = await handler("tool_result")(event, ctx);

    assert.deepEqual(result, {
      content: [...event.content, { text: OVERLAY, type: "text" }],
      structuredContent: event.structuredContent,
    });
  });
}

test("a continuation read of the writer's SKILL.md is left unchanged", async (t) => {
  const project = makeProject(t, OVERLAY);
  const event = await readEvent(project, { offset: 2, path: SKILL_FILE });
  const { ctx } = makeContext(project);

  const result = await handler("tool_result")(event, ctx);

  assert.equal(result, undefined);
});

for (const { file, label } of [
  { file: path.join(SKILL_DIR, "references", "type-detection.md"), label: "another file" },
  { file: SETUP_SKILL_FILE, label: "another skill's SKILL.md" },
]) {
  test(`a read of ${label} is left unchanged`, async (t) => {
    const project = makeProject(t, OVERLAY);
    const event = await readEvent(project, { path: file });
    const { ctx } = makeContext(project);

    const result = await handler("tool_result")(event, ctx);

    assert.equal(result, undefined);
  });
}

test("a write tool result for the writer's SKILL.md path is left unchanged", async (t) => {
  const project = makeProject(t, OVERLAY);
  const event = {
    content: [{ text: "Wrote SKILL.md", type: "text" }],
    input: { content: "x", path: SKILL_FILE },
    isError: false,
    toolCallId: "call-1",
    toolName: "write",
    type: "tool_result",
  };
  const { ctx } = makeContext(project);

  const result = await handler("tool_result")(event, ctx);

  assert.equal(result, undefined);
});

test("a read event without a string path is left unchanged", async (t) => {
  const project = makeProject(t, OVERLAY);
  const event = { ...(await readEvent(project, { path: SKILL_FILE })), input: {} };
  const { ctx } = makeContext(project);

  const result = await handler("tool_result")(event, ctx);

  assert.equal(result, undefined);
});

test("an errored read of the writer's SKILL.md is left unchanged", async (t) => {
  const project = makeProject(t, OVERLAY);
  const event = { ...(await readEvent(project, { path: SKILL_FILE })), isError: true };
  const { ctx } = makeContext(project);

  const result = await handler("tool_result")(event, ctx);

  assert.equal(result, undefined);
});

for (const { label, overlay } of [
  { label: "no overlay file", overlay: undefined },
  { label: "an overlay file holding only whitespace", overlay: " \n\n" },
]) {
  test(`with ${label}, a read of the writer's SKILL.md is left unchanged without a warning`, async (t) => {
    const project = makeProject(t, overlay);
    const event = await readEvent(project, { path: SKILL_FILE });
    const { ctx, notifications } = makeContext(project);

    const result = await handler("tool_result")(event, ctx);

    assert.equal(result, undefined);
    assert.deepEqual(notifications, []);
  });
}

// Root reads any file, so the permission case cannot fail there.
const isRoot = typeof process.getuid === "function" && process.getuid() === 0;

for (const { arrange, label, reason, skip } of [
  {
    arrange: (file: string): void => {
      mkdirSync(file);
    },
    label: "is a directory",
    reason: (_file: string): string => "it is not a regular file",
    skip: false,
  },
  {
    arrange: (file: string): void => {
      symlinkSync(path.join(path.dirname(file), "missing.md"), file);
    },
    label: "is a symlink to a missing file",
    reason: (_file: string): string => "it is a symbolic link whose target does not exist",
    skip: false,
  },
  {
    arrange: (file: string): void => {
      writeFileSync(file, OVERLAY);
      chmodSync(file, 0o000);
    },
    label: "is a file without read permission",
    reason: (file: string): string => `EACCES: permission denied, open '${file}'`,
    skip: isRoot,
  },
  {
    arrange: (file: string): void => {
      const directory = path.dirname(file);
      rmSync(directory, { recursive: true });
      symlinkSync(path.basename(directory), directory);
    },
    label: "is below a symlink loop",
    reason: (file: string): string => `ELOOP: too many symbolic links encountered, lstat '${file}'`,
    skip: false,
  },
  {
    // Without O_NONBLOCK on the open, this case blocks the test process instead of failing.
    arrange: (file: string): void => {
      execFileSync("/usr/bin/mkfifo", [file], { timeout: 5000 });
    },
    label: "is a FIFO",
    reason: (_file: string): string => "it is not a regular file",
    skip: false,
  },
]) {
  test(`an overlay path that ${label} turns the read of the writer's SKILL.md into an error naming the path, with a warning`, { skip }, async (t) => {
    const project = makeProject(t, undefined);
    const file = path.join(project, OVERLAY_RELATIVE_PATH);
    arrange(file);
    const event = await readEvent(project, { path: SKILL_FILE });
    const { ctx, notifications } = makeContext(project);
    const text = `commit-message-writer: the project overlay ${file} could not be read: ${reason(file)}`;

    const result = await handler("tool_result")(event, ctx);

    assert.deepEqual(result, {
      content: [...event.content, { text, type: "text" }],
      isError: true,
      structuredContent: event.structuredContent,
    });
    assert.deepEqual(notifications, [{ level: "warning", message: text }]);
  });
}

test("an unreadable overlay writes the warning to stderr when pi has no UI", async (t) => {
  const project = makeProject(t, undefined);
  const file = path.join(project, OVERLAY_RELATIVE_PATH);
  mkdirSync(file);
  const event = await readEvent(project, { path: SKILL_FILE });
  const { ctx, notifications } = makeContext(project, false);
  const written: string[] = [];
  t.mock.method(process.stderr, "write", (chunk: string) => {
    written.push(chunk);
    return true;
  });

  await handler("tool_result")(event, ctx);

  t.mock.restoreAll();
  assert.deepEqual(written, [`commit-message-writer: the project overlay ${file} could not be read: it is not a regular file\n`]);
  assert.deepEqual(notifications, []);
});

test("a prompt expanded from /skill:writing-commit-messages gets the overlay as a hidden message", async (t) => {
  const project = makeProject(t, OVERLAY);
  const { ctx } = makeContext(project);

  const result = await handler("before_agent_start")(userPromptEvent(skillBlockPrompt("writing-commit-messages", SKILL_FILE)), ctx);

  assert.deepEqual(result, { message: { content: OVERLAY, customType: "commit-message-writer-overlay", display: false } });
});

for (const { label, prompt } of [
  { label: "another skill", prompt: skillBlockPrompt("setting-up-commit-message-writer-extension", SETUP_SKILL_FILE) },
  { label: "plain text", prompt: "write a commit message for the staged changes" },
  { label: "plain text that mentions the skill block later", prompt: `see ${skillBlockPrompt("writing-commit-messages", SKILL_FILE)}` },
]) {
  test(`a prompt with ${label} gets no message`, async (t) => {
    const project = makeProject(t, OVERLAY);
    const { ctx } = makeContext(project);

    const result = await handler("before_agent_start")(userPromptEvent(prompt), ctx);

    assert.equal(result, undefined);
  });
}

test("a run started by a custom message gets no overlay message", async (t) => {
  const project = makeProject(t, OVERLAY);
  const { ctx } = makeContext(project);
  const event = { message: { content: "x", customType: "other", display: true, role: "custom", timestamp: 0 }, messageType: "custom" };

  const result = await handler("before_agent_start")(event, ctx);

  assert.equal(result, undefined);
});

test("without an overlay file, a prompt expanded from /skill:writing-commit-messages gets neither a message nor a warning", async (t) => {
  const project = makeProject(t, undefined);
  const { ctx, notifications } = makeContext(project);

  const result = await handler("before_agent_start")(userPromptEvent(skillBlockPrompt("writing-commit-messages", SKILL_FILE)), ctx);

  assert.equal(result, undefined);
  assert.deepEqual(notifications, []);
});

test("an unreadable overlay gives a prompt expanded from /skill:writing-commit-messages a hidden message naming the path, with a warning", async (t) => {
  const project = makeProject(t, undefined);
  const file = path.join(project, OVERLAY_RELATIVE_PATH);
  mkdirSync(file);
  const { ctx, notifications } = makeContext(project);
  const text = `commit-message-writer: the project overlay ${file} could not be read: it is not a regular file`;

  const result = await handler("before_agent_start")(userPromptEvent(skillBlockPrompt("writing-commit-messages", SKILL_FILE)), ctx);

  assert.deepEqual(result, { message: { content: text, customType: "commit-message-writer-overlay", display: false } });
  assert.deepEqual(notifications, [{ level: "warning", message: text }]);
});

test("a failure outside the overlay file gives a prompt expanded from /skill:writing-commit-messages a hidden message, with a warning", async (t) => {
  const project = makeProject(t, OVERLAY);
  const { ctx, notifications } = makeContext(project);
  const brokenContext = { ...ctx, cwd: undefined };

  const result = await handler("before_agent_start")(userPromptEvent(skillBlockPrompt("writing-commit-messages", SKILL_FILE)), brokenContext);

  const text = `commit-message-writer: the project overlay could not be loaded: The "paths[0]" argument must be of type string. Received undefined`;
  assert.deepEqual(result, { message: { content: text, customType: "commit-message-writer-overlay", display: false } });
  assert.deepEqual(notifications, [{ level: "warning", message: text }]);
});

test("a prompt expanded from a same-name skill at another location gets no message", async (t) => {
  const project = makeProject(t, OVERLAY);
  const otherSkill = path.join(project, ".pi", "skills", "writing-commit-messages", "SKILL.md");
  mkdirSync(path.dirname(otherSkill), { recursive: true });
  writeFileSync(otherSkill, "---\nname: writing-commit-messages\ndescription: x\n---\n");
  const { ctx } = makeContext(project);

  const result = await handler("before_agent_start")(userPromptEvent(skillBlockPrompt("writing-commit-messages", otherSkill)), ctx);

  assert.equal(result, undefined);
});

test("a prompt expanded from the writer's skill through a symlinked directory gets the overlay as a hidden message", async (t) => {
  const project = makeProject(t, OVERLAY);
  const link = path.join(project, "skill-link");
  symlinkSync(SKILL_DIR, link);
  const { ctx } = makeContext(project);
  const prompt = skillBlockPrompt("writing-commit-messages", path.join(link, "SKILL.md"));

  const result = await handler("before_agent_start")(userPromptEvent(prompt), ctx);

  assert.deepEqual(result, { message: { content: OVERLAY, customType: "commit-message-writer-overlay", display: false } });
});

/**
Runs both handlers with pi's working directory at `cwd` and returns the overlay text each delivered,
`undefined` for a handler that delivered nothing, and the warnings shown.
*/
async function deliveredOverlays(
  cwd: string,
): Promise<{ notifications: Notification[]; read: string | undefined; skill: string | undefined }> {
  const { ctx, notifications } = makeContext(cwd);
  const readResult = (await handler("tool_result")(await readEvent(cwd, { path: SKILL_FILE }), ctx)) as
    | undefined
    | { content: { text?: string }[] };
  const skillResult = (await handler("before_agent_start")(
    userPromptEvent(skillBlockPrompt("writing-commit-messages", SKILL_FILE)),
    ctx,
  )) as undefined | { message: { content: string } };
  return { notifications, read: readResult?.content.at(-1)?.text, skill: skillResult?.message.content };
}

test("from a subdirectory of the project, both paths deliver the overlay at the project root", async (t) => {
  const project = makeProject(t, OVERLAY);
  const subdirectory = path.join(project, "src", "deep");
  mkdirSync(subdirectory, { recursive: true });

  assert.deepEqual(await deliveredOverlays(subdirectory), { notifications: [], read: OVERLAY, skill: OVERLAY });
});

test("a regular file named .claude in a subdirectory does not stop the search for the project overlay", async (t) => {
  const project = makeProject(t, OVERLAY);
  const subdirectory = path.join(project, "src");
  mkdirSync(subdirectory);
  writeFileSync(path.join(subdirectory, ".claude"), "");

  assert.deepEqual(await deliveredOverlays(subdirectory), { notifications: [], read: OVERLAY, skill: OVERLAY });
});

test("an overlay in the directory above the git root is ignored by both paths", async (t) => {
  const project = makeProject(t, undefined);
  const above = path.dirname(project);
  mkdirSync(path.dirname(path.join(above, OVERLAY_RELATIVE_PATH)), { recursive: true });
  writeFileSync(path.join(above, OVERLAY_RELATIVE_PATH), OVERLAY);

  assert.deepEqual(await deliveredOverlays(project), { notifications: [], read: undefined, skill: undefined });
});

test("from a subdirectory of a project without an overlay, both paths deliver nothing", async (t) => {
  const project = makeProject(t, undefined);
  const subdirectory = path.join(project, "src");
  mkdirSync(subdirectory);

  assert.deepEqual(await deliveredOverlays(subdirectory), { notifications: [], read: undefined, skill: undefined });
});

/**
Writes `content` as the overlay under `root` in `directory`, creating the parent directories, and
returns the overlay path.
*/
function writeOverlayUnder(directory: string, root: string, content: string): string {
  const file = path.join(directory, root, OVERLAY_SUBPATH);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
  return file;
}

for (const root of [".agents", ".pi", ".claude"]) {
  test(`an overlay under ${root} alone reaches both paths without a warning`, async (t) => {
    const project = makeProject(t, undefined);
    writeOverlayUnder(project, root, OVERLAY);

    assert.deepEqual(await deliveredOverlays(project), { notifications: [], read: OVERLAY, skill: OVERLAY });
  });
}

test("a root that is a symlink to a directory supplies the overlay in it to both paths", async (t) => {
  const project = makeProject(t, undefined);
  writeOverlayUnder(project, "shared", OVERLAY);
  symlinkSync("shared", path.join(project, ".pi"));

  assert.deepEqual(await deliveredOverlays(project), { notifications: [], read: OVERLAY, skill: OVERLAY });
});

for (const { roots, used } of [
  { roots: [".agents", ".pi"], used: ".agents" },
  { roots: [".agents", ".claude"], used: ".agents" },
  { roots: [".pi", ".claude"], used: ".pi" },
  { roots: [".agents", ".pi", ".claude"], used: ".agents" },
]) {
  test(`overlays under ${roots.join(", ")} deliver the one under ${used} and warn with every path`, async (t) => {
    const project = makeProject(t, undefined);
    const files = roots.map((root) => writeOverlayUnder(project, root, `overlay from ${root}\n`));
    const usedFile = path.join(project, used, OVERLAY_SUBPATH);
    const warning = {
      level: "warning",
      message: `commit-message-writer: project overlays found at ${files.join(", ")}; using ${usedFile}. Remove the others.`,
    };

    assert.deepEqual(await deliveredOverlays(project), {
      notifications: [warning, warning],
      read: `overlay from ${used}\n`,
      skill: `overlay from ${used}\n`,
    });
  });
}

test("an unreadable overlay under the root with the highest precedence is an error even when another root holds a readable one", async (t) => {
  const project = makeProject(t, undefined);
  const file = path.join(project, OVERLAY_RELATIVE_PATH);
  mkdirSync(file);
  const other = writeOverlayUnder(project, ".claude", OVERLAY);
  const { ctx, notifications } = makeContext(project);
  const event = await readEvent(project, { path: SKILL_FILE });
  const text = `commit-message-writer: the project overlay ${file} could not be read: it is not a regular file`;

  const result = await handler("tool_result")(event, ctx);

  assert.deepEqual(result, { content: [...event.content, { text, type: "text" }], isError: true, structuredContent: event.structuredContent });
  assert.deepEqual(notifications, [
    { level: "warning", message: `commit-message-writer: project overlays found at ${file}, ${other}; using ${file}. Remove the others.` },
    { level: "warning", message: text },
  ]);
});

test("the overlay in the nearest directory is used, and overlays under other roots further up are not reported", async (t) => {
  const project = makeProject(t, OVERLAY);
  const subdirectory = path.join(project, "src");
  writeOverlayUnder(subdirectory, ".claude", "nearer overlay\n");

  assert.deepEqual(await deliveredOverlays(subdirectory), { notifications: [], read: "nearer overlay\n", skill: "nearer overlay\n" });
});

test("an overlay at the former .claude/hook-contexts path is not read", async (t) => {
  const project = makeProject(t, undefined);
  const former = path.join(project, ".claude", "hook-contexts", "writing-commit-messages.md");
  mkdirSync(path.dirname(former), { recursive: true });
  writeFileSync(former, OVERLAY);

  assert.deepEqual(await deliveredOverlays(project), { notifications: [], read: undefined, skill: undefined });
});
