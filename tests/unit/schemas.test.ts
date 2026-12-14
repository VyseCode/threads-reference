import assert from "node:assert/strict";
import test from "node:test";
import {
  draftCreateSchema,
  feedQuerySchema,
  insightsQuerySchema,
  loginSchema,
  notificationReadSchema,
  passwordChangeSchema,
  pollCreateSchema,
  pollVoteSchema,
  postCreateSchema,
  profileUpdateSchema,
  quoteCreateSchema,
  registerSchema,
  searchQuerySchema,
  settingsUpdateSchema,
} from "../../src/lib/schemas";
import { clampLimit, decodeCursor, encodeCursor } from "../../src/lib/pagination";
import {
  escapeRegex,
  hydratePoll,
  initials,
  parseMentions,
  parseTopics,
  pollPercentages,
} from "../../src/lib/serialize";

const oid = "0123456789abcdef01234567";

test("register: valid payload passes, weak password and bad username fail", () => {
  assert.equal(
    registerSchema.safeParse({ username: "Nova_Builds", email: "NOVA@weave.test", password: "Demo1234!" }).success,
    true,
  );
  assert.equal(
    registerSchema.safeParse({ username: "bad name!", email: "a@b.test", password: "Demo1234!" }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({ username: "nova", email: "a@b.test", password: "short" }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({ username: "nova", email: "not-an-email", password: "Demo1234!" }).success,
    false,
  );
});

test("register: unknown fields rejected (strict)", () => {
  assert.equal(
    registerSchema.safeParse({ username: "nova", email: "a@b.test", password: "Demo1234!", isAdmin: true }).success,
    false,
  );
});

test("login schema accepts email + password", () => {
  assert.equal(loginSchema.safeParse({ email: "nova@weave.test", password: "x" }).success, true);
  assert.equal(loginSchema.safeParse({ email: "nope", password: "x" }).success, false);
});

test("post create: 500-char boundary, empty rejected, parent/quote ids validated", () => {
  assert.equal(postCreateSchema.safeParse({ content: "x".repeat(500) }).success, true);
  assert.equal(postCreateSchema.safeParse({ content: "x".repeat(501) }).success, false);
  assert.equal(postCreateSchema.safeParse({ content: "   " }).success, false);
  assert.equal(postCreateSchema.safeParse({ content: "hi", parentId: oid }).success, true);
  assert.equal(postCreateSchema.safeParse({ content: "hi", parentId: "nope" }).success, false);
  assert.equal(postCreateSchema.safeParse({ content: "hi", spoiler: true, altText: "a cat" }).success, true);
});

test("quote and draft schemas mirror post limits", () => {
  assert.equal(quoteCreateSchema.safeParse({ content: "my take" }).success, true);
  assert.equal(quoteCreateSchema.safeParse({ content: "" }).success, false);
  assert.equal(draftCreateSchema.safeParse({ content: "draft", parentId: oid }).success, true);
  assert.equal(draftCreateSchema.safeParse({ content: "x".repeat(501) }).success, false);
});

test("profile PATCH: empty rejected, locked identity fields rejected", () => {
  assert.equal(profileUpdateSchema.safeParse({ bio: "hello" }).success, true);
  assert.equal(profileUpdateSchema.safeParse({}).success, false);
  assert.equal(profileUpdateSchema.safeParse({ username: "hacked" }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ followerCount: 9999 }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ avatarColor: "red" }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ avatarColor: "#2563eb" }).success, true);
});

test("settings PATCH: toggles only, empty rejected", () => {
  assert.equal(settingsUpdateSchema.safeParse({ isPrivate: true }).success, true);
  assert.equal(settingsUpdateSchema.safeParse({ notifyLikes: false }).success, true);
  assert.equal(settingsUpdateSchema.safeParse({}).success, false);
  assert.equal(settingsUpdateSchema.safeParse({ email: "x@y.test" }).success, false);
});

test("password change requires current + 8-char new password", () => {
  assert.equal(
    passwordChangeSchema.safeParse({ currentPassword: "old", newPassword: "NewPass123!" }).success,
    true,
  );
  assert.equal(
    passwordChangeSchema.safeParse({ currentPassword: "old", newPassword: "short" }).success,
    false,
  );
});

test("notification read: id or all required", () => {
  assert.equal(notificationReadSchema.safeParse({ id: oid }).success, true);
  assert.equal(notificationReadSchema.safeParse({ all: true }).success, true);
  assert.equal(notificationReadSchema.safeParse({}).success, false);
});

test("feed/search/insights query schemas clamp via zod bounds", () => {
  assert.equal(feedQuerySchema.safeParse({ tab: "foryou", limit: 20 }).success, true);
  assert.equal(feedQuerySchema.safeParse({ tab: "bogus" }).success, false);
  assert.equal(searchQuerySchema.safeParse({ q: "ab", type: "people" }).success, true);
  assert.equal(searchQuerySchema.safeParse({ q: "a", type: "people" }).success, false);
  assert.equal(searchQuerySchema.safeParse({ q: "x".repeat(101) }).success, false);
  assert.equal(insightsQuerySchema.safeParse({ days: 7 }).success, true);
  assert.equal(insightsQuerySchema.safeParse({ days: 31 }).success, false);
});

test("cursor encode/decode round-trips and rejects tampering", () => {
  const when = new Date("2026-01-02T03:04:05.000Z");
  const encoded = encodeCursor(when, oid);
  const decoded = decodeCursor(encoded);
  assert.equal(decoded?.id, oid);
  assert.equal(decoded?.createdAt, when.toISOString());
  assert.equal(decodeCursor(null), null);
  assert.throws(() => decodeCursor("!!!not-base64!!!"));
  assert.throws(() => decodeCursor(Buffer.from(JSON.stringify({ c: "x", i: "y" })).toString("base64url")));
});

test("clampLimit bounds server-side", () => {
  assert.equal(clampLimit(null), 20);
  assert.equal(clampLimit("9999"), 50);
  assert.equal(clampLimit("0"), 1);
  assert.equal(clampLimit("-5"), 1);
  assert.equal(clampLimit("abc"), 20);
  assert.equal(clampLimit("7"), 7);
});

test("escapeRegex neutralizes regex metacharacters", () => {
  assert.equal(escapeRegex(".*"), "\\.\\*");
  assert.equal(escapeRegex("a+b?c"), "a\\+b\\?c");
  assert.equal(new RegExp(escapeRegex(".*")).test("anything"), false);
  assert.equal(new RegExp(escapeRegex(".*")).test("literal .* here"), true);
});

test("parseMentions and parseTopics extract handles and hashtags", () => {
  assert.deepEqual(parseMentions("hi @Nova_Builds and @eli_ships!"), ["nova_builds", "eli_ships"]);
  assert.deepEqual(parseTopics("shipping #BuildInPublic today #buildinpublic"), ["buildinpublic"]);
  assert.deepEqual(parseMentions("no mentions here"), []);
  assert.deepEqual(parseTopics("no topics"), []);
});

test("poll create: 2-4 options, 25-char cap, preset durations, distinct options", () => {
  assert.equal(pollCreateSchema.safeParse({ options: ["Yes", "No"], durationHours: 24 }).success, true);
  assert.equal(pollCreateSchema.safeParse({ options: ["A", "B", "C", "D"], durationHours: 1 }).success, true);
  assert.equal(pollCreateSchema.safeParse({ options: ["Only"], durationHours: 24 }).success, false);
  assert.equal(pollCreateSchema.safeParse({ options: ["A", "B", "C", "D", "E"], durationHours: 24 }).success, false);
  assert.equal(pollCreateSchema.safeParse({ options: ["x".repeat(26), "B"], durationHours: 24 }).success, false);
  assert.equal(pollCreateSchema.safeParse({ options: ["Same", "same"], durationHours: 24 }).success, false);
  assert.equal(pollCreateSchema.safeParse({ options: ["A", "B"], durationHours: 2 }).success, false);
  assert.equal(pollCreateSchema.safeParse({ options: ["A", "B"], durationHours: 168 }).success, true);
  assert.equal(pollCreateSchema.safeParse({ options: ["A", "B"], durationHours: 24, extra: 1 }).success, false);
});

test("poll rides along on post and draft schemas; vote schema bounds the index", () => {
  assert.equal(
    postCreateSchema.safeParse({ content: "Pick one", poll: { options: ["A", "B"], durationHours: 6 } }).success,
    true,
  );
  assert.equal(
    postCreateSchema.safeParse({ content: "Pick one", poll: { options: ["A"], durationHours: 6 } }).success,
    false,
  );
  assert.equal(
    draftCreateSchema.safeParse({ content: "Later", poll: { options: ["A", "B"], durationHours: 168 } }).success,
    true,
  );
  assert.equal(pollVoteSchema.safeParse({ optionIndex: 0 }).success, true);
  assert.equal(pollVoteSchema.safeParse({ optionIndex: 3 }).success, true);
  assert.equal(pollVoteSchema.safeParse({ optionIndex: 4 }).success, false);
  assert.equal(pollVoteSchema.safeParse({ optionIndex: -1 }).success, false);
  assert.equal(pollVoteSchema.safeParse({ optionIndex: 1.5 }).success, false);
});

test("poll percentages: largest-remainder rounding always sums to 100, zero votes stay zero", () => {
  assert.deepEqual(pollPercentages([1, 1, 1], 3), [34, 33, 33]);
  assert.deepEqual(pollPercentages([2, 1], 3), [67, 33]);
  assert.deepEqual(pollPercentages([5, 3, 2], 10), [50, 30, 20]);
  assert.deepEqual(pollPercentages([0, 0], 0), [0, 0]);
  assert.deepEqual(pollPercentages([7], 7), [100]);
  for (const counts of [[1, 2, 3, 4], [9, 1], [3, 3, 3, 1]]) {
    const total = counts.reduce((a, b) => a + b, 0);
    assert.equal(pollPercentages(counts, total).reduce((a, b) => a + b, 0), 100);
  }
});

test("hydratePoll: results hidden until vote/expiry/author, expired freezes", () => {
  const endsAt = new Date(Date.now() + 60 * 60 * 1000);
  const poll = { options: ["A", "B"], voteCounts: [3, 1], endsAt, totalVotes: 4 };
  const stranger = hydratePoll(poll, null, false);
  assert.equal(stranger.showResults, false);
  assert.equal(stranger.percentages, null);
  assert.equal(stranger.expired, false);
  const voter = hydratePoll(poll, 1, false);
  assert.equal(voter.showResults, true);
  assert.deepEqual(voter.percentages, [75, 25]);
  const author = hydratePoll(poll, null, true);
  assert.equal(author.showResults, true);
  const past = hydratePoll({ ...poll, endsAt: new Date(Date.now() - 1000) }, null, false);
  assert.equal(past.expired, true);
  assert.equal(past.showResults, true);
  assert.deepEqual(past.percentages, [75, 25]);
});

test("initials handles single and multi-word names", () => {
  assert.equal(initials("Nova Reyes"), "NR");
  assert.equal(initials("nova"), "NO");
  assert.equal(initials(""), "?");
});
