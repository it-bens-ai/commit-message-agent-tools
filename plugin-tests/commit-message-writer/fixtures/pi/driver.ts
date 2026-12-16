// Scripted model for pi_e2e.bats. Registers the faux provider (model faux/faux-1), answers each
// model request with the next turn of the $SCENARIO script, and records every request's messages
// in $TRACE so the suite can assert what the package's skills and extension put in front of the
// model.
import { appendFileSync } from "node:fs";
import { fauxAssistantMessage, fauxProvider, type FauxResponseFactory, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

function requiredEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`driver.ts: ${name} must be set`);
  }
  return value;
}

const SCENARIO = requiredEnvironmentVariable("SCENARIO");
const TRACE = requiredEnvironmentVariable("TRACE");
const SKILL_LOCATION = /<location>([^<]+\/writing-commit-messages\/SKILL\.md)<\/location>/;

/**
Returns the path pi lists for the writing-commit-messages skill in the request's system prompt.
Throws when pi lists no such skill.
*/
function skillLocation(messages: unknown[]): string {
  const match = SKILL_LOCATION.exec(JSON.stringify(messages[0]));
  if (match?.[1] === undefined) {
    throw new Error("driver.ts: the system prompt lists no writing-commit-messages skill");
  }
  return match[1];
}

type Turn = (messages: unknown[]) => ReturnType<typeof fauxAssistantMessage>;

const done: Turn = () => fauxAssistantMessage(fauxText("done"));

/**
One assistant turn per model request; the last turn ends the run with plain text.
*/
const SCENARIOS: Record<string, Turn[]> = {
  // The model loads the skill itself: a read of SKILL.md from the top, then a continuation read.
  read: [
    (messages) => fauxAssistantMessage(fauxToolCall("read", { path: skillLocation(messages) }, { id: "read-skill" })),
    (messages) =>
      fauxAssistantMessage(fauxToolCall("read", { offset: 2, path: skillLocation(messages) }, { id: "read-skill-continuation" })),
    done,
  ],
  // The prompt is `/skill:writing-commit-messages`, which pi expands before the first request.
  skill: [done],
};

const turns = SCENARIOS[SCENARIO];
if (turns === undefined) {
  throw new Error(`driver.ts: unknown SCENARIO ${SCENARIO}`);
}

const responses: FauxResponseFactory[] = turns.map((turn) => (context) => {
  appendFileSync(TRACE, `${JSON.stringify(context.messages)}\n`);
  return turn(context.messages);
});

export default function driver(pi: ExtensionAPI): void {
  const faux = fauxProvider();
  faux.setResponses(responses);
  pi.registerProvider(faux.provider);
}
