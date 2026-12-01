import { run, args } from "./pat.js";
import { expect, test, vi } from "vitest";

vi.mock("execa", () => {
  return {
    execa: () => {
      return Promise.resolve({
        stdout: "test123",
      });
    },
  };
});

test("adoPat", async () => {
  const pat = await run({
    displayName: "test",
    organization: "test",
    promptHint: "test",
    scope: ["test"],
  });

  expect(pat).toBe("test123");
});

test("adoPat args", () => {
  const commandArgs = args({
    displayName: "test",
    organization: "test",
    promptHint: "test",
    scope: ["test"],
  });

  expect(commandArgs).toEqual([
    "ado",
    "pat",
    "--prompt-hint",
    "test",
    "--organization",
    "test",
    "--display-name",
    "test",
    "--scope",
    "test",
    "--output",
    "json",
  ]);
});

test("adoPat args preserve values and pass optional flags and repeated scopes separately", () => {
  const commandArgs = args({
    displayName: 'test "display" name',
    organization: "test org",
    promptHint: "test hint",
    scope: ["vso.packaging", "vso.code"],
    output: "token",
    mode: "devicecode",
    domain: "example.com",
    timeout: "200",
  });

  expect(commandArgs).toEqual([
    "ado",
    "pat",
    "--prompt-hint",
    "test hint",
    "--organization",
    "test org",
    "--display-name",
    'test "display" name',
    "--scope",
    "vso.packaging",
    "--scope",
    "vso.code",
    "--output",
    "token",
    "--mode",
    "devicecode",
    "--domain",
    "example.com",
    "--timeout",
    "200",
  ]);
});
