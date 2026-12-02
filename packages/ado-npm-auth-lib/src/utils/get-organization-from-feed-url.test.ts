import { getOrganizationFromFeedUrl } from "./get-organization-from-feed-url.js";
import { expect, test } from "vitest";

test("should get the correct projects from the feed url", () => {
  const stuff = getOrganizationFromFeedUrl(
    "https://pkgs.dev.azure.com/org/proj/_packaging/feedname/npm/registry/",
  );

  expect(stuff).toBe("org");
});

test("should get the correct projects from the feed url with only a project name", () => {
  const stuff = getOrganizationFromFeedUrl(
    "https://pkgs.dev.azure.com/org/proj/_packaging/feedname/npm/registry/",
  );

  expect(stuff).toBe("org");
});

test("should get the correct projects from the feed url with only a project name but without _packaging", () => {
  const stuff = getOrganizationFromFeedUrl(
    "https://org.dev.azure.com/org/proj/feedname/npm/registry/",
  );

  expect(stuff).toBe("org");
});

test("should work for legacy vs urls", () => {
  const stuff = getOrganizationFromFeedUrl(
    "https://org.pkgs.visualstudio.com/proj/_packaging/feed/npm/registry/",
  );

  expect(stuff).toBe("org");
});

test.each([
  [
    "org; touch /tmp/pwned #",
    "dev.azure.com/org; touch /tmp/pwned #/proj/_packaging/feed/npm/registry/",
  ],
  [
    "$(id)",
    "https://pkgs.dev.azure.com/$(id)/proj/_packaging/feed/npm/registry/",
  ],
  [
    "backticks",
    "https://pkgs.dev.azure.com/`id`/proj/_packaging/feed/npm/registry/",
  ],
  [
    "ampersand",
    "https://pkgs.dev.azure.com/org&calc/proj/_packaging/feed/npm/registry/",
  ],
  [
    "double ampersand",
    "https://pkgs.dev.azure.com/org&&calc/proj/_packaging/feed/npm/registry/",
  ],
  [
    "pipe",
    "https://pkgs.dev.azure.com/org|calc/proj/_packaging/feed/npm/registry/",
  ],
  [
    "caret",
    "https://pkgs.dev.azure.com/org^calc/proj/_packaging/feed/npm/registry/",
  ],
  [
    "percent-encoded",
    "https://pkgs.dev.azure.com/org%26calc/proj/_packaging/feed/npm/registry/",
  ],
])(
  "should reject organizations containing shell metacharacters (%s)",
  (_, url) => {
    expect(getOrganizationFromFeedUrl(url)).toBe("");
  },
);

test.each([
  "https://attackerdev.azure.com/contoso/proj/_packaging/feed/npm/registry/",
  "https://contoso.myvisualstudio.com/proj/_packaging/feed/npm/registry/",
  "https://contoso.visualstudio.com.evil.com/proj/_packaging/feed/npm/registry/",
  "https://dev.azure.com.evil.com/contoso/proj/_packaging/feed/npm/registry/",
])("should reject hosts that are not Azure DevOps (%s)", (url) => {
  expect(getOrganizationFromFeedUrl(url)).toBe("");
});

test("should accept the bare dev.azure.com host", () => {
  expect(
    getOrganizationFromFeedUrl(
      "https://dev.azure.com/my-org/proj/_packaging/feed/npm/registry/",
    ),
  ).toBe("my-org");
});
