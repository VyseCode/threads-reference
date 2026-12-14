#!/usr/bin/env node
/**
 * HTTP smoke matrix for Weave. Manual cookie jar, asserts status + shape.
 * Run against the production build: BASE_URL=http://localhost:4007 npm run smoke
 */
const BASE = process.env.BASE_URL || "http://localhost:4007";
let failures = 0;
let checks = 0;

function check(name, cond, detail = "") {
  checks++;
  if (cond) {
    console.log(`  ok  ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name} ${detail}`);
  }
}

class Jar {
  constructor() {
    this.cookies = new Map();
  }
  async fetch(path, init = {}) {
    const cookieHeader = [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
        ...init.headers,
      },
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      for (const part of setCookie.split(/,(?=\s*[^;]+?=)/)) {
        const [pair] = part.split(";");
        const eq = pair.indexOf("=");
        if (eq > 0) {
          const name = pair.slice(0, eq).trim();
          const value = pair.slice(eq + 1).trim();
          if (value) this.cookies.set(name, value);
          else this.cookies.delete(name);
        }
      }
    }
    const text = await res.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text };
    }
    return { status: res.status, body, headers: res.headers };
  }
}

const noLeak = (body) => {
  const s = JSON.stringify(body ?? {});
  return !/passwordHash|JWT_SECRET|MONGODB_URI|bcrypt|\$2[aby]\$/.test(s);
};

async function main() {
  console.log(`Smoke against ${BASE}`);

  // Health
  {
    const jar = new Jar();
    const r = await jar.fetch("/api/health");
    check("health 200", r.status === 200 && r.body.status === "ok", `got ${r.status}`);
  }

  // Auth: me unauthenticated -> 200 {user:null}
  const anon = new Jar();
  {
    const r = await anon.fetch("/api/auth/me");
    check("me anon 200 null", r.status === 200 && r.body.user === null, `got ${r.status}`);
  }

  // Auth: wrong password 401
  {
    const r = await anon.fetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "nova@weave.test", password: "wrong-password" }),
    });
    check("login wrong pw 401", r.status === 401, `got ${r.status}`);
    check("error envelope shape", r.body?.error?.code && typeof r.body?.error?.message === "string");
    check("no leak in error", noLeak(r.body));
  }

  // Auth: weak password register 400
  {
    const r = await anon.fetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "weakling", email: "weak@weave.test", password: "short" }),
    });
    check("register weak pw 400", r.status === 400, `got ${r.status}`);
  }

  // Auth: login demo user
  const jar = new Jar();
  {
    const r = await jar.fetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "nova@weave.test", password: "Demo1234!" }),
    });
    check("login 200", r.status === 200 && r.body.user?.username === "nova_builds", `got ${r.status}`);
    check("login returns self payload (email + prefs)", r.body.user?.email === "nova@weave.test" && r.body.user?.notifications?.likes === true);
    check("no leak in login", noLeak(r.body));
    const cookie = [...jar.cookies.entries()].find(([k]) => k.includes("session"));
    check("session cookie set", Boolean(cookie));
  }

  // Auth: duplicate register 409
  {
    const r = await new Jar().fetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username: "nova_builds", email: "nova@weave.test", password: "Demo1234!" }),
    });
    check("register duplicate 409", r.status === 409, `got ${r.status}`);
  }

  // Feed foryou + pagination walk
  {
    const r = await jar.fetch("/api/feed?tab=foryou&limit=5");
    check("feed foryou 200", r.status === 200 && Array.isArray(r.body.posts), `got ${r.status}`);
    check("feed page size <=5", r.body.posts.length <= 5);
    const seen = new Set(r.body.posts.map((p) => p.id));
    let cursor = r.body.nextCursor;
    let pages = 0;
    let dup = false;
    while (cursor && pages < 10) {
      const next = await jar.fetch(`/api/feed?tab=foryou&limit=5&cursor=${encodeURIComponent(cursor)}`);
      if (next.status !== 200) break;
      for (const p of next.body.posts) {
        if (seen.has(p.id)) dup = true;
        seen.add(p.id);
      }
      cursor = next.body.nextCursor;
      pages++;
    }
    check("feed cursor walk no dups", !dup && seen.size >= 10, `seen=${seen.size}`);
  }

  // Feed following
  {
    const r = await jar.fetch("/api/feed?tab=following&limit=5");
    check("feed following 200", r.status === 200 && Array.isArray(r.body.posts), `got ${r.status}`);
  }

  // Tampered cursor 400
  {
    const r = await jar.fetch("/api/feed?tab=foryou&cursor=garbage!!!");
    check("tampered cursor 400", r.status === 400, `got ${r.status}`);
  }

  // Create post
  let myPostId;
  {
    const r = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "Smoke test post from the gate. Hello Weave! #smoketest", altText: "test alt text" }),
    });
    check("create post 201", r.status === 201 && r.body.post?.id, `got ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    myPostId = r.body.post?.id;
    check("post has author", r.body.post?.author?.username === "nova_builds");
    check("post topic parsed", r.body.post?.topicSlugs?.includes("smoketest"));
  }

  // Overlong post 400
  {
    const r = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "x".repeat(501) }),
    });
    check("overlong post 400", r.status === 400, `got ${r.status}`);
  }

  // Reply chain: reply -> reply to reply
  let replyId;
  {
    const r = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "First reply in the smoke chain.", parentId: myPostId }),
    });
    check("reply 201 depth1", r.status === 201 && r.body.post?.depth === 1, `got ${r.status}`);
    replyId = r.body.post?.id;
    const r2 = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "Second-level reply.", parentId: replyId }),
    });
    check("nested reply depth2", r2.status === 201 && r2.body.post?.depth === 2, `got ${r2.status}`);
  }

  // Post detail + tree + replies
  {
    const r = await jar.fetch(`/api/posts/${myPostId}`);
    check("post detail 200", r.status === 200 && r.body.post?.id === myPostId, `got ${r.status}`);
    const tree = await jar.fetch(`/api/posts/${myPostId}/tree`);
    check("tree 200 has nodes", tree.status === 200 && tree.body.nodes?.length >= 3, `got ${tree.status} n=${tree.body.nodes?.length}`);
    const replies = await jar.fetch(`/api/posts/${myPostId}/replies`);
    check("replies 200", replies.status === 200 && replies.body.posts?.length >= 1, `got ${replies.status}`);
  }

  // Like toggle on/off
  {
    const r1 = await jar.fetch(`/api/posts/${myPostId}/like`, { method: "POST" });
    check("like on", r1.status === 200 && r1.body.liked === true, `got ${r1.status}`);
    const r2 = await jar.fetch(`/api/posts/${myPostId}/like`, { method: "POST" });
    check("like off", r2.status === 200 && r2.body.liked === false, `got ${r2.status}`);
  }

  // Repost toggle
  {
    const r = await jar.fetch(`/api/posts/${myPostId}/repost`, { method: "POST" });
    check("repost on", r.status === 200 && r.body.reposted === true, `got ${r.status}`);
    await jar.fetch(`/api/posts/${myPostId}/repost`, { method: "POST" });
  }

  // Quote
  let quoteId;
  {
    const r = await jar.fetch(`/api/posts/${myPostId}/quote`, {
      method: "POST",
      body: JSON.stringify({ content: "Quoting myself for the smoke test." }),
    });
    check("quote 201 embeds original", r.status === 201 && r.body.post?.quote?.id === myPostId, `got ${r.status}`);
    quoteId = r.body.post?.id;
  }

  // View counter (other user views my post)
  {
    const jar2 = new Jar();
    await jar2.fetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "mira@weave.test", password: "Demo1234!" }),
    });
    const before = await jar2.fetch(`/api/posts/${myPostId}`);
    const v = await jar2.fetch(`/api/posts/${myPostId}/view`, { method: "POST" });
    check("view increments", v.status === 200 && v.body.viewCount >= (before.body.post?.viewCount ?? 0), `got ${v.status}`);
    // Mira likes my post -> notification for nova
    await jar2.fetch(`/api/posts/${myPostId}/like`, { method: "POST" });
    // Mira mentions nova
    const mention = await jar2.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "Hey @nova_builds, smoke mention check." }),
    });
    check("mention post 201", mention.status === 201, `got ${mention.status}`);
  }

  // Follow toggle (nova follows zara if not already; toggle twice to restore-ish)
  {
    const before = await jar.fetch("/api/users/zara_codes");
    const wasFollowing = before.body.user?.following;
    const r = await jar.fetch("/api/users/zara_codes/follow", { method: "POST" });
    check("follow toggle 200", r.status === 200 && typeof r.body.following === "boolean", `got ${r.status}`);
    check("follow state flipped", r.body.following === !wasFollowing);
    await jar.fetch("/api/users/zara_codes/follow", { method: "POST" }); // restore
  }

  // Self-follow 400
  {
    const r = await jar.fetch("/api/users/nova_builds/follow", { method: "POST" });
    check("self-follow 400", r.status === 400, `got ${r.status}`);
  }

  // Profile + tabs
  {
    const r = await jar.fetch("/api/users/nova_builds");
    check("profile 200", r.status === 200 && r.body.user?.username === "nova_builds", `got ${r.status}`);
    const posts = await jar.fetch("/api/users/nova_builds/posts?tab=posts&limit=5");
    check("profile posts tab", posts.status === 200 && Array.isArray(posts.body.posts));
    const replies = await jar.fetch("/api/users/nova_builds/posts?tab=replies&limit=5");
    check("profile replies tab", replies.status === 200 && Array.isArray(replies.body.posts));
    const reposts = await jar.fetch("/api/users/nova_builds/posts?tab=reposts&limit=5");
    check("profile reposts tab", reposts.status === 200 && Array.isArray(reposts.body.posts));
    const followers = await jar.fetch("/api/users/nova_builds/followers?limit=5");
    check("followers list", followers.status === 200 && Array.isArray(followers.body.users));
    const following = await jar.fetch("/api/users/nova_builds/following?limit=5");
    check("following list", following.status === 200 && Array.isArray(following.body.users));
    const missing = await jar.fetch("/api/users/does_not_exist_xyz");
    check("unknown user 404", missing.status === 404, `got ${missing.status}`);
  }

  // Search: people/posts/topics + regex escape
  {
    const people = await jar.fetch("/api/search?q=nova&type=people");
    check("search people", people.status === 200 && people.body.users?.length >= 1, `got ${people.status}`);
    const posts = await jar.fetch("/api/search?q=ramen&type=posts");
    check("search posts", posts.status === 200 && posts.body.posts?.length >= 1, `got ${posts.status}`);
    const topics = await jar.fetch("/api/search?q=build&type=topics");
    check("search topics", topics.status === 200 && topics.body.topics?.length >= 1, `got ${topics.status}`);
    const evil = await jar.fetch(`/api/search?q=${encodeURIComponent(".*")}&type=posts`);
    check("search regex escaped (no dump)", evil.status === 200 && (evil.body.posts?.length ?? 99) < 50, `got ${evil.status} n=${evil.body.posts?.length}`);
    const short = await jar.fetch("/api/search?q=a&type=posts");
    check("search min-length 400", short.status === 400, `got ${short.status}`);
  }

  // Topics
  {
    const list = await jar.fetch("/api/topics");
    check("topics list", list.status === 200 && list.body.topics?.length >= 5, `got ${list.status}`);
    const one = await jar.fetch("/api/topics/buildinpublic");
    check("topic detail + arc", one.status === 200 && one.body.arc?.length >= 3, `got ${one.status} arc=${one.body.arc?.length}`);
    const missing = await jar.fetch("/api/topics/nope_topic_xyz");
    check("unknown topic 404", missing.status === 404, `got ${missing.status}`);
  }

  // Notifications: nova should have unread from mira's like/mention
  {
    const r = await jar.fetch("/api/notifications?limit=10");
    check("notifications 200", r.status === 200 && Array.isArray(r.body.notifications), `got ${r.status}`);
    check("unreadCount present", typeof r.body.unreadCount === "number" && r.body.unreadCount >= 1, `unread=${r.body.unreadCount}`);
    const first = r.body.notifications[0];
    if (first) {
      const read = await jar.fetch("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ id: first.id }),
      });
      check("mark one read", read.status === 200, `got ${read.status}`);
    }
    const all = await jar.fetch("/api/notifications/read", {
      method: "POST",
      body: JSON.stringify({ all: true }),
    });
    check("mark all read", all.status === 200, `got ${all.status}`);
    const after = await jar.fetch("/api/notifications?limit=1");
    check("unread cleared", after.body.unreadCount === 0, `unread=${after.body.unreadCount}`);
  }

  // Drafts: create -> publish -> gone; create -> delete
  {
    const created = await jar.fetch("/api/drafts", {
      method: "POST",
      body: JSON.stringify({ content: "Smoke draft, please publish me." }),
    });
    check("draft create 201", created.status === 201 && created.body.draft?.id, `got ${created.status}`);
    const draftId = created.body.draft?.id;
    const published = await jar.fetch(`/api/drafts/${draftId}/publish`, { method: "POST" });
    check("draft publish 201", published.status === 201 && published.body.post?.content?.includes("publish me"), `got ${published.status}`);
    const again = await jar.fetch(`/api/drafts/${draftId}/publish`, { method: "POST" });
    check("draft republish 404", again.status === 404, `got ${again.status}`);

    const d2 = await jar.fetch("/api/drafts", {
      method: "POST",
      body: JSON.stringify({ content: "Smoke draft to discard." }),
    });
    const del = await jar.fetch(`/api/drafts/${d2.body.draft.id}`, { method: "DELETE" });
    check("draft delete", del.status === 200, `got ${del.status}`);
  }

  // Insights
  {
    const r = await jar.fetch("/api/insights?days=7");
    check("insights 200", r.status === 200 && r.body.totals && Array.isArray(r.body.mostReplied), `got ${r.status}`);
  }

  // Hide-for-everyone: author sees, others 404
  {
    const hide = await jar.fetch(`/api/posts/${quoteId}/hide`, { method: "POST" });
    check("hide own post", hide.status === 200 && hide.body.post?.hidden === true, `got ${hide.status}`);
    const jar2 = new Jar();
    await jar2.fetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "mira@weave.test", password: "Demo1234!" }),
    });
    const asOther = await jar2.fetch(`/api/posts/${quoteId}`);
    check("hidden post 404 for others", asOther.status === 404, `got ${asOther.status}`);
    const asAuthor = await jar.fetch(`/api/posts/${quoteId}`);
    check("hidden post visible to author", asAuthor.status === 200, `got ${asAuthor.status}`);
  }

  // Delete: non-author 404 (ownership hiding), author 200 then 404
  {
    const jar2 = new Jar();
    await jar2.fetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "mira@weave.test", password: "Demo1234!" }),
    });
    const asOther = await jar2.fetch(`/api/posts/${myPostId}`, { method: "DELETE" });
    check("non-author delete 404 (hidden)", asOther.status === 404, `got ${asOther.status}`);
    const del = await jar.fetch(`/api/posts/${myPostId}`, { method: "DELETE" });
    check("author delete 200", del.status === 200, `got ${del.status}`);
    const gone = await jar.fetch(`/api/posts/${myPostId}`);
    check("deleted post 404", gone.status === 404, `got ${gone.status}`);
  }

  // Settings: profile patch + locked field 400 + notification toggle gates notifs
  {
    const patch = await jar.fetch("/api/me/profile", {
      method: "PATCH",
      body: JSON.stringify({ bio: "Smoke-updated bio." }),
    });
    check("profile patch 200", patch.status === 200 && patch.body.user?.bio === "Smoke-updated bio.", `got ${patch.status}`);
    const locked = await jar.fetch("/api/me/profile", {
      method: "PATCH",
      body: JSON.stringify({ followerCount: 9999 }),
    });
    check("locked field patch 400", locked.status === 400, `got ${locked.status}`);
    const empty = await jar.fetch("/api/me/profile", {
      method: "PATCH",
      body: JSON.stringify({}),
    });
    check("empty patch 400", empty.status === 400, `got ${empty.status}`);
    // restore bio
    await jar.fetch("/api/me/profile", {
      method: "PATCH",
      body: JSON.stringify({ bio: "Building in public. Next.js + MongoDB, one thread at a time." }),
    });
  }

  // Polls: create -> vote -> change vote -> expiry freeze; invalid shapes 400
  {
    const created = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({
        content: "Smoke poll: tabs or no tabs? #smoketest",
        poll: { options: ["Tabs", "No tabs"], durationHours: 24 },
      }),
    });
    check("poll post 201 with poll payload", created.status === 201 && created.body.post?.poll?.options?.length === 2, `got ${created.status}`);
    const pollId = created.body.post?.id;
    check("poll starts with zero votes", created.body.post?.poll?.totalVotes === 0);
    check("author sees live totals (results visible)", created.body.post?.poll?.showResults === true);

    const badCount = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "Bad poll", poll: { options: ["Only"], durationHours: 24 } }),
    });
    check("poll with 1 option 400", badCount.status === 400, `got ${badCount.status}`);
    const badDuration = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "Bad poll", poll: { options: ["A", "B"], durationHours: 2 } }),
    });
    check("poll with bad duration 400", badDuration.status === 400, `got ${badDuration.status}`);
    const badLength = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "Bad poll", poll: { options: ["x".repeat(26), "B"], durationHours: 24 } }),
    });
    check("poll option over 25 chars 400", badLength.status === 400, `got ${badLength.status}`);

    // Another user votes; results hidden before voting, visible after.
    const jar2 = new Jar();
    await jar2.fetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "mira@weave.test", password: "Demo1234!" }),
    });
    const before = await jar2.fetch(`/api/posts/${pollId}`);
    check("non-voter sees no percentages", before.body.post?.poll?.percentages === null && before.body.post?.poll?.showResults === false);
    const vote1 = await jar2.fetch(`/api/posts/${pollId}/poll`, {
      method: "POST",
      body: JSON.stringify({ optionIndex: 0 }),
    });
    check("vote 200 records choice", vote1.status === 200 && vote1.body.post?.poll?.myVote === 0, `got ${vote1.status}`);
    check("voter sees results summing to 100", vote1.body.post?.poll?.percentages?.reduce((a, b) => a + b, 0) === 100);
    check("totalVotes incremented once", vote1.body.post?.poll?.totalVotes === 1);

    // Change vote: still one vote total, bucket moves.
    const vote2 = await jar2.fetch(`/api/posts/${pollId}/poll`, {
      method: "POST",
      body: JSON.stringify({ optionIndex: 1 }),
    });
    check("change vote keeps single vote", vote2.status === 200 && vote2.body.post?.poll?.totalVotes === 1 && vote2.body.post?.poll?.myVote === 1, `got ${vote2.status}`);
    check("changed vote moves the bucket", vote2.body.post?.poll?.voteCounts?.[1] === 1 && vote2.body.post?.poll?.voteCounts?.[0] === 0);

    // Out-of-range option rejected server-side.
    const badVote = await jar2.fetch(`/api/posts/${pollId}/poll`, {
      method: "POST",
      body: JSON.stringify({ optionIndex: 9 }),
    });
    check("out-of-range vote 400", badVote.status === 400, `got ${badVote.status}`);

    // Voting on a non-poll post 400 (use a fresh visible post — myPostId is
    // deleted later in the matrix, and mira may not see every post).
    const fresh = await jar.fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "Plain post for the non-poll vote check." }),
    });
    const noPoll = await jar2.fetch(`/api/posts/${fresh.body.post.id}/poll`, {
      method: "POST",
      body: JSON.stringify({ optionIndex: 0 }),
    });
    check("vote on non-poll post 400", noPoll.status === 400, `got ${noPoll.status}`);
    await jar.fetch(`/api/posts/${fresh.body.post.id}`, { method: "DELETE" });

    // Expired seeded poll rejects votes and shows frozen results.
    const feed = await jar.fetch("/api/feed?tab=foryou&limit=20");
    const expired = feed.body.posts?.find((p) => p.poll?.expired);
    check("expired seeded poll in feed", Boolean(expired?.id));
    if (expired) {
      check("expired poll shows results to everyone", expired.poll.showResults === true && Array.isArray(expired.poll.percentages));
      const late = await jar2.fetch(`/api/posts/${expired.id}/poll`, {
        method: "POST",
        body: JSON.stringify({ optionIndex: 0 }),
      });
      check("vote on expired poll 400 poll_closed", late.status === 400 && late.body?.error?.code === "poll_closed", `got ${late.status} ${late.body?.error?.code}`);
    }

    // Draft-held poll publishes through the normal pipeline.
    const draft = await jar.fetch("/api/drafts", {
      method: "POST",
      body: JSON.stringify({
        content: "Draft poll, publish me.",
        poll: { options: ["Ship it", "Hold it"], durationHours: 6 },
      }),
    });
    check("draft with poll 201", draft.status === 201 && draft.body.draft?.poll?.options?.length === 2, `got ${draft.status}`);
    const published = await jar.fetch(`/api/drafts/${draft.body.draft.id}/publish`, { method: "POST" });
    check("draft poll publishes live", published.status === 201 && published.body.post?.poll?.options?.length === 2 && published.body.post?.poll?.expired === false, `got ${published.status}`);

    // Cleanup: remove the smoke poll post.
    await jar.fetch(`/api/posts/${pollId}`, { method: "DELETE" });
  }

  // Unauthenticated mutation 401
  {
    const r = await new Jar().fetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ content: "should fail" }),
    });
    check("unauthenticated post 401", r.status === 401, `got ${r.status}`);
  }

  // Logout then reuse cookie -> me null
  {
    await jar.fetch("/api/auth/logout", { method: "POST" });
    const r = await jar.fetch("/api/auth/me");
    check("after logout me null", r.status === 200 && r.body.user === null, `got ${r.status}`);
  }

  console.log(`\n${checks - failures}/${checks} checks passed`);
  if (failures > 0) {
    console.error(`SMOKE FAILED: ${failures} failure(s)`);
    process.exit(1);
  }
  console.log("SMOKE PASSED");
}

main().catch((error) => {
  console.error("Smoke crashed:", error);
  process.exit(1);
});
