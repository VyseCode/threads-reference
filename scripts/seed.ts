import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import {
  Draft,
  Follow,
  Like,
  Notification,
  PollVote,
  Post,
  Repost,
  Topic,
  TopicPost,
  User,
} from "@/lib/models";

const DEMO_PASSWORD = "Demo1234!";

type SeedUser = {
  seedKey: string;
  username: string;
  displayName: string;
  email: string;
  avatarColor: string;
  bio: string;
  link: string;
  isPrivate?: boolean;
};

const seedUsers: SeedUser[] = [
  { seedKey: "user-nova", username: "nova_builds", displayName: "Nova Reyes", email: "nova@weave.test", avatarColor: "#2563eb", bio: "Building in public. Next.js + MongoDB, one thread at a time.", link: "nova.example" },
  { seedKey: "user-mira", username: "mira_codes", displayName: "Mira Chen", email: "mira@weave.test", avatarColor: "#db2777", bio: "Frontend dev. Design systems, motion, and very opinionated CSS.", link: "mira.example" },
  { seedKey: "user-eli", username: "eli_ships", displayName: "Eli Morgan", email: "eli@weave.test", avatarColor: "#059669", bio: "Backend + infra. Indexes are a love language.", link: "" },
  { seedKey: "user-noor", username: "noor_ops", displayName: "Noor Patel", email: "noor@weave.test", avatarColor: "#d97706", bio: "Ops lead. Keeping the servers green so you don't have to.", link: "noor.example" },
  { seedKey: "user-ada", username: "ada_writes", displayName: "Ada Okafor", email: "ada@weave.test", avatarColor: "#7c3aed", bio: "Writer. Essays on technology, care work, and slow internet.", link: "ada.example" },
  { seedKey: "user-cleo", username: "cleo_story", displayName: "Cleo Rivera", email: "cleo@weave.test", avatarColor: "#0891b2", bio: "Storyteller. I turn changelogs into narratives.", link: "" },
  { seedKey: "user-ren", username: "ren_eats", displayName: "Ren Ito", email: "ren@weave.test", avatarColor: "#ea580c", bio: "Home cook, spreadsheet enthusiast. Ramen rankings on request.", link: "" },
  { seedKey: "user-ivy", username: "ivy_data", displayName: "Ivy Thompson", email: "ivy@weave.test", avatarColor: "#0d9488", bio: "Data analyst. Dashboards are my love language.", link: "ivy.example" },
  { seedKey: "user-theo", username: "theo_reads", displayName: "Theo Lindqvist", email: "theo@weave.test", avatarColor: "#4f46e5", bio: "Book club host. Currently re-reading everything.", link: "" },
  { seedKey: "user-priya", username: "priya_moves", displayName: "Priya Nair", email: "priya@weave.test", avatarColor: "#be185d", bio: "Marathoner + product manager. Miles before meetings.", link: "priya.example" },
  { seedKey: "user-marco", username: "marco_films", displayName: "Marco Ruiz", email: "marco@weave.test", avatarColor: "#b45309", bio: "Filmmaker. Short films about cities that never sleep.", link: "" },
  { seedKey: "user-june", username: "june_grows", displayName: "June Park", email: "june@weave.test", avatarColor: "#16a34a", bio: "Urban gardener. Tomatoes, compost, patience.", link: "june.example" },
  { seedKey: "user-omar", username: "omar_sounds", displayName: "Omar Haddad", email: "omar@weave.test", avatarColor: "#9333ea", bio: "Audio engineer. I hear compression artifacts in my sleep.", link: "" },
  { seedKey: "user-lena", username: "lena_draws", displayName: "Lena Fischer", email: "lena@weave.test", avatarColor: "#e11d48", bio: "Illustrator. Ink, watercolor, and one very patient cat.", link: "lena.example" },
  { seedKey: "user-sam", username: "sam_teaches", displayName: "Sam Whitaker", email: "sam@weave.test", avatarColor: "#0284c7", bio: "Teacher. Explaining recursion with recursion.", link: "" },
  { seedKey: "user-zara", username: "zara_codes", displayName: "Zara Ahmed", email: "zara@weave.test", avatarColor: "#65a30d", bio: "Indie hacker. Shipping tiny tools people actually use.", link: "zara.example" },
  { seedKey: "user-finn", username: "finn_wanders", displayName: "Finn O'Connell", email: "finn@weave.test", avatarColor: "#0f766e", bio: "Trail runner. Maps, weather windows, strong opinions on socks.", link: "" },
  { seedKey: "user-wren", username: "wren_private", displayName: "Wren Alvarez", email: "wren@weave.test", avatarColor: "#a21caf", bio: "Private account. Posting for friends and fellow night owls.", link: "", isPrivate: true },
];

type SeedPost = {
  seedKey: string;
  author: string; // username
  content: string;
  parentKey?: string;
  quoteKey?: string;
  topics?: string[];
  altText?: string;
  spoiler?: boolean;
  hidden?: boolean;
  poll?: { options: string[]; durationHours: number };
  hoursAgo: number;
};

const seedPosts: SeedPost[] = [
  // --- buildinpublic story arc (topic thread) ---
  { seedKey: "post-arc-1", author: "nova_builds", content: "Day 1 of building Weave in public: a tiny social app where every conversation is a thread you can actually follow. No algorithm, just people. #buildinpublic", topics: ["buildinpublic"], hoursAgo: 96 },
  { seedKey: "post-arc-2", author: "nova_builds", content: "Day 2: the hardest part wasn't the feed — it was deciding what a reply *is*. Is it a comment? A branch? We chose branches. Every reply grows the tree. #buildinpublic", topics: ["buildinpublic"], hoursAgo: 80 },
  { seedKey: "post-arc-3", author: "eli_ships", content: "The tree model pays off in the database too: one root id per conversation, cursor pagination on createdAt+id, and the whole thread hydrates in a handful of queries. Boring tech wins again.", parentKey: "post-arc-2", hoursAgo: 78 },
  { seedKey: "post-arc-4", author: "nova_builds", content: "Day 3: shipped the conversation-tree visualizer. You can finally *see* a 40-reply argument branch and merge. It looks like a river delta. #buildinpublic", topics: ["buildinpublic"], hoursAgo: 72 },
  { seedKey: "post-arc-5", author: "mira_codes", content: "As the person who has to draw that river delta: connector lines, depth caps, and collapsing deep branches took three iterations. Worth it. The tree view is the best screen in the app now.", parentKey: "post-arc-4", hoursAgo: 70 },
  { seedKey: "post-arc-6", author: "nova_builds", content: "Day 4: topics became story arcs. Group related posts, order them, read them like chapters. Launch post next. #buildinpublic", topics: ["buildinpublic"], hoursAgo: 48 },
  { seedKey: "post-arc-7", author: "zara_codes", content: "This is the feature I didn't know I wanted. My changelog posts are a mess across three platforms — an ordered arc would fix that overnight.", parentKey: "post-arc-6", hoursAgo: 46 },
  { seedKey: "post-arc-8", author: "nova_builds", content: "Day 5: Weave is live (locally, lovingly). 18 fictional friends, 60+ posts, zero real data. Come argue about reply trees. #buildinpublic", topics: ["buildinpublic"], hoursAgo: 24 },

  // --- deep reply tree: the great ramen debate ---
  { seedKey: "post-ramen-1", author: "ren_eats", content: "Unpopular opinion: instant ramen with a soft egg and scallions beats most restaurant bowls. Fight me. #food", topics: ["food"], hoursAgo: 60 },
  { seedKey: "post-ramen-2", author: "june_grows", content: "Counterpoint: the egg is doing all the work. A great broth needs no garnish heroics. Also, your scallions are from my garden, you're welcome.", parentKey: "post-ramen-1", hoursAgo: 59 },
  { seedKey: "post-ramen-3", author: "ren_eats", content: "@june_grows the scallions ARE the garnish heroics. Respectfully, the egg is a team player.", parentKey: "post-ramen-2", hoursAgo: 58 },
  { seedKey: "post-ramen-4", author: "marco_films", content: "Filming a ramen documentary now, thanks. This thread is my treatment.", parentKey: "post-ramen-1", hoursAgo: 57 },
  { seedKey: "post-ramen-5", author: "ren_eats", content: "@marco_films Act 1: the packet. Act 2: the egg. Act 3: June's scallions steal the show.", parentKey: "post-ramen-4", hoursAgo: 56 },
  { seedKey: "post-ramen-6", author: "priya_moves", content: "Post-long-run ramen is a food group. I will not be taking questions.", parentKey: "post-ramen-1", hoursAgo: 55 },
  { seedKey: "post-ramen-7", author: "june_grows", content: "@priya_moves Correct. Carbs + sodium + warmth = recovery. Science.", parentKey: "post-ramen-6", hoursAgo: 54 },
  { seedKey: "post-ramen-8", author: "ren_eats", content: "Verdict after 200 replies: egg stays, scallions stay, June wins on sourcing. Thread locked (affectionately).", parentKey: "post-ramen-3", hoursAgo: 50 },

  // --- design thread ---
  { seedKey: "post-design-1", author: "mira_codes", content: "Hot take: most apps don't need a design system, they need fewer buttons. Density is a feature. #design", topics: ["design"], hoursAgo: 52 },
  { seedKey: "post-design-2", author: "lena_draws", content: "As an illustrator: yes. Every screen I've ever loved had restraint. The feed you can scan in 3 seconds wins.", parentKey: "post-design-1", hoursAgo: 51 },
  { seedKey: "post-design-3", author: "mira_codes", content: "@lena_draws Exactly. Tokens first, components second, screens last. If a value isn't a token, it doesn't exist.", parentKey: "post-design-2", hoursAgo: 50 },
  { seedKey: "post-design-4", author: "cleo_story", content: "Counterpoint from marketing: sometimes the button IS the story. But I'll concede 80% of screens.", parentKey: "post-design-1", hoursAgo: 49 },
  { seedKey: "post-design-5", author: "mira_codes", content: "Conceded and noted. The other 20% get the big pill button and the nice shadow.", parentKey: "post-design-4", hoursAgo: 48 },

  // --- books ---
  { seedKey: "post-books-1", author: "theo_reads", content: "Book club pick for March: a novel where every chapter is told by a different unreliable narrator. We meet Thursdays. Bring strong opinions. #books", topics: ["books"], hoursAgo: 44 },
  { seedKey: "post-books-2", author: "ada_writes", content: "Unreliable narrators are just honest people with better PR. I'm in.", parentKey: "post-books-1", hoursAgo: 43 },
  { seedKey: "post-books-3", author: "theo_reads", content: "@ada_writes Chapter 4 will change your mind twice. See you Thursday.", parentKey: "post-books-2", hoursAgo: 42 },
  { seedKey: "post-books-4", author: "sam_teaches", content: "Assigning chapter 4 as homework and pretending it's for the students.", parentKey: "post-books-1", hoursAgo: 41 },

  // --- running / outdoors ---
  { seedKey: "post-run-1", author: "priya_moves", content: "Marathon week 9: long run done before sunrise, coffee tastes 40% better at mile 18. #running", topics: ["running"], hoursAgo: 40 },
  { seedKey: "post-run-2", author: "finn_wanders", content: "Mile 18 coffee is a known physiological phenomenon. Also: your sock choice matters more than your shoes. I will die on this hill (trail).", parentKey: "post-run-1", hoursAgo: 39 },
  { seedKey: "post-run-3", author: "priya_moves", content: "@finn_wanders The hill is a trail hill and I respect it. Merino forever.", parentKey: "post-run-2", hoursAgo: 38 },
  { seedKey: "post-run-4", author: "finn_wanders", content: "Trail report: ridge line is clear, river crossing is knee-deep, views are unfairly good. #running", topics: ["running"], hoursAgo: 20 },

  // --- garden ---
  { seedKey: "post-garden-1", author: "june_grows", content: "First tomatoes of the season. June's garden update: the compost finally smells like soil instead of regret. #garden", topics: ["garden"], hoursAgo: 36 },
  { seedKey: "post-garden-2", author: "ren_eats", content: "Those tomatoes are going in a salad with your scallions and I will credit the garden in the caption.", parentKey: "post-garden-1", hoursAgo: 35 },
  { seedKey: "post-garden-3", author: "june_grows", content: "@ren_eats Credit accepted. Payment in ramen.", parentKey: "post-garden-2", hoursAgo: 34 },

  // --- music / audio ---
  { seedKey: "post-audio-1", author: "omar_sounds", content: "Unpopular audio opinion: loudness normalization ruined dynamic range and nobody talks about it. #music", topics: ["music"], hoursAgo: 33 },
  { seedKey: "post-audio-2", author: "marco_films", content: "As a filmmaker: dialogue intelligibility won, dynamics lost. Trade accepted, feelings complicated.", parentKey: "post-audio-1", hoursAgo: 32 },
  { seedKey: "post-audio-3", author: "omar_sounds", content: "@marco_films Exactly. We optimized for the worst speaker on the worst train. The mix suffers in silence.", parentKey: "post-audio-2", hoursAgo: 31 },

  // --- teaching / misc standalone posts ---
  { seedKey: "post-teach-1", author: "sam_teaches", content: "Explained recursion today by explaining recursion. A student asked 'when does it stop?' — the correct answer and also the curriculum. #teaching", topics: ["teaching"], hoursAgo: 30 },
  { seedKey: "post-teach-2", author: "zara_codes", content: "I learned more from one patient teacher than a year of tutorials. Shoutout to every Sam out there.", parentKey: "post-teach-1", hoursAgo: 29 },
  { seedKey: "post-data-1", author: "ivy_data", content: "Weekly dashboard ritual: check the three numbers that matter, ignore the forty that don't. #data", topics: ["data"], hoursAgo: 28 },
  { seedKey: "post-data-2", author: "noor_ops", content: "Ops version: green dashboards, quiet pagers, boring is beautiful.", parentKey: "post-data-1", hoursAgo: 27 },
  { seedKey: "post-essay-1", author: "ada_writes", content: "New essay: slow internet is not a bug, it's a design choice we keep un-choosing. Link in bio. #writing", topics: ["writing"], hoursAgo: 26 },
  { seedKey: "post-essay-2", author: "cleo_story", content: "Read it twice. The paragraph about dial-up patience should be framed.", parentKey: "post-essay-1", hoursAgo: 25 },
  { seedKey: "post-film-1", author: "marco_films", content: "Short film #12 is done: one night, one train platform, zero dialogue. Premiering Friday. #film", topics: ["film"], hoursAgo: 22 },
  { seedKey: "post-film-2", author: "lena_draws", content: "Zero dialogue and I already cried at the storyboard. Friday can't come fast enough.", parentKey: "post-film-1", hoursAgo: 21 },
  { seedKey: "post-draw-1", author: "lena_draws", content: "Inktober warm-up: the cat sat on the sketchbook for 40 minutes. The sketch is now mostly cat. #art", topics: ["art"], hoursAgo: 18, altText: "A watercolor sketch of a cat asleep on an open sketchbook" },
  { seedKey: "post-draw-2", author: "mira_codes", content: "The cat is the art. The sketchbook is the frame. @lena_draws you know this.", parentKey: "post-draw-1", hoursAgo: 17 },
  { seedKey: "post-night-1", author: "wren_private", content: "Night owl post: the city at 2am belongs to bakers, nurses, and people who just finished a very long thread. #nightowls", topics: ["nightowls"], hoursAgo: 16 },
  { seedKey: "post-night-2", author: "omar_sounds", content: "2am studio crew checking in. The quiet hours are for mixing.", parentKey: "post-night-1", hoursAgo: 15 },
  { seedKey: "post-spoiler-1", author: "theo_reads", content: "Book club spoiler warning: the narrator in chapter 9 is the lighthouse keeper's brother. Discuss. (Blurred on purpose — tap to reveal.) #books", topics: ["books"], hoursAgo: 14, spoiler: true },
  { seedKey: "post-spoiler-2", author: "ada_writes", content: "I gasped so loud my cat left the room. @theo_reads you monster (affectionate).", parentKey: "post-spoiler-1", hoursAgo: 13 },
  { seedKey: "post-hidden-1", author: "nova_builds", content: "Draft-thought I am hiding from everyone except me: the tree visualizer might be the whole product. (Author-only hidden post — others see a 404.)", hoursAgo: 12, hidden: true },
  { seedKey: "post-quote-src", author: "ada_writes", content: "A thread is just a conversation that learned to keep its receipts. #writing", topics: ["writing"], hoursAgo: 11 },
  { seedKey: "post-quote-1", author: "cleo_story", content: "This. Every word of this. Receipts, branches, the whole archive.", quoteKey: "post-quote-src", hoursAgo: 10 },
  { seedKey: "post-quote-2", author: "nova_builds", content: "Quoting @ada_writes because she said in one line what my roadmap says in forty pages.", quoteKey: "post-quote-src", hoursAgo: 9 },
  { seedKey: "post-ops-1", author: "noor_ops", content: "Deployed on a Friday and nothing broke. Please clap. (Quietly, so we don't jinx it.) #ops", topics: ["ops"], hoursAgo: 8 },
  { seedKey: "post-ops-2", author: "eli_ships", content: "Clapping in lowercase so the servers can't hear. Well done.", parentKey: "post-ops-1", hoursAgo: 7 },
  { seedKey: "post-hello-1", author: "zara_codes", content: "Hello Weave! Tiny tools, big feelings. I ship a micro-tool every Friday. #buildinpublic", topics: ["buildinpublic"], hoursAgo: 6 },
  { seedKey: "post-hello-2", author: "nova_builds", content: "Welcome @zara_codes — your Friday tools are the highlight of my feed.", parentKey: "post-hello-1", hoursAgo: 5 },
  { seedKey: "post-hello-3", author: "zara_codes", content: "@nova_builds Thank you! This week's tool: a hashtag-to-story-arc converter. Meta, but useful.", parentKey: "post-hello-2", hoursAgo: 4 },
  { seedKey: "post-fresh-1", author: "mira_codes", content: "Fresh coat of paint on the composer: alt text, spoiler blur, and a draft queue. Accessibility is a feature, not a checkbox. #design", topics: ["design"], hoursAgo: 3 },
  { seedKey: "post-fresh-2", author: "sam_teaches", content: "Teaching moment: alt text is just good description. My students write better captions now.", parentKey: "post-fresh-1", hoursAgo: 2 },
  { seedKey: "post-fresh-3", author: "nova_builds", content: "Last one tonight: insights are live. Most-replied posts, charted. Go find your most-argued-with thread. #buildinpublic", topics: ["buildinpublic"], hoursAgo: 1 },
  // --- polls (one live, one already expired) ---
  { seedKey: "post-poll-live", author: "nova_builds", content: "Community check: what should the next Weave deep-dive be? Vote below — results show after you vote. #buildinpublic", topics: ["buildinpublic"], poll: { options: ["Conversation trees", "Topic story arcs", "Draft queue", "Insights"], durationHours: 24 }, hoursAgo: 2 },
  { seedKey: "post-poll-expired", author: "mira_codes", content: "Settled last week: tabs or no tabs? The poll has closed, results are frozen. #design", topics: ["design"], poll: { options: ["Tabs", "No tabs"], durationHours: 1 }, hoursAgo: 50 },
];

const seedTopics = [
  { seedKey: "topic-buildinpublic", slug: "buildinpublic", name: "Build in public", description: "Founders and builders sharing the messy middle, one post at a time." },
  { seedKey: "topic-food", slug: "food", name: "Food", description: "Ramen debates, garden hauls, and strong opinions about eggs." },
  { seedKey: "topic-design", slug: "design", name: "Design", description: "Tokens, density, and the occasional big pill button." },
  { seedKey: "topic-books", slug: "books", name: "Books", description: "Book club picks, unreliable narrators, and chapter-9 spoilers." },
  { seedKey: "topic-running", slug: "running", name: "Running", description: "Long runs, trail reports, and sock discourse." },
  { seedKey: "topic-garden", slug: "garden", name: "Garden", description: "Tomatoes, compost, and scallion diplomacy." },
  { seedKey: "topic-music", slug: "music", name: "Music", description: "Mixing desks, dynamics, and loudness wars." },
  { seedKey: "topic-writing", slug: "writing", name: "Writing", description: "Essays, threads with receipts, and slow internet." },
  { seedKey: "topic-film", slug: "film", name: "Film", description: "Short films and silent platforms." },
  { seedKey: "topic-art", slug: "art", name: "Art", description: "Ink, watercolor, and cats on sketchbooks." },
  { seedKey: "topic-data", slug: "data", name: "Data", description: "Three numbers that matter." },
  { seedKey: "topic-ops", slug: "ops", name: "Ops", description: "Green dashboards and Friday deploys." },
  { seedKey: "topic-teaching", slug: "teaching", name: "Teaching", description: "Recursion, explained recursively." },
  { seedKey: "topic-nightowls", slug: "nightowls", name: "Night owls", description: "For bakers, nurses, and 2am thread finishers." },
];

const arcOrder = [
  "post-arc-1",
  "post-arc-2",
  "post-arc-4",
  "post-arc-6",
  "post-arc-8",
];

async function upsertUser(fixture: SeedUser, passwordHash: string) {
  return User.findOneAndUpdate(
    { seedKey: fixture.seedKey },
    {
      $set: {
        seedKey: fixture.seedKey,
        username: fixture.username,
        displayName: fixture.displayName,
        email: fixture.email,
        password: passwordHash,
        avatarColor: fixture.avatarColor,
        bio: fixture.bio,
        link: fixture.link,
        isPrivate: fixture.isPrivate ?? false,
        hideCounts: false,
        notifications: { likes: true, replies: true, follows: true, mentions: true, reposts: true },
      },
      $setOnInsert: { followerCount: 0, followingCount: 0, postCount: 0 },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
}

async function seed() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/threads_ref";
  const dbName = new URL(uri).pathname.replace(/^\//, "") || "threads_ref";
  if (!dbName.endsWith("_ref") || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to seed unexpected database: ${dbName}`);
  }

  await connectDB();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const now = Date.now();

  // Users
  const userIds = new Map<string, mongoose.Types.ObjectId>();
  for (const fixture of seedUsers) {
    const user = await upsertUser(fixture, passwordHash);
    userIds.set(fixture.username, user._id);
  }
  const byName = (u: string) => userIds.get(u)!;

  // Topics
  for (const t of seedTopics) {
    await Topic.findOneAndUpdate(
      { seedKey: t.seedKey },
      { $set: { seedKey: t.seedKey, slug: t.slug, name: t.name, description: t.description } },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  // Posts (dependency order: parents/quotes first via two passes)
  const postIds = new Map<string, mongoose.Types.ObjectId>();
  const sorted = [...seedPosts].sort((a, b) => b.hoursAgo - a.hoursAgo);
  for (const fixture of sorted) {
    const parentId = fixture.parentKey ? postIds.get(fixture.parentKey) ?? null : null;
    const quoteOfId = fixture.quoteKey ? postIds.get(fixture.quoteKey) ?? null : null;
    const parentPost = fixture.parentKey
      ? ((await Post.findOne({ seedKey: fixture.parentKey }).select("depth rootId").lean()) as {
          depth: number;
          rootId: mongoose.Types.ObjectId | null;
          _id: mongoose.Types.ObjectId;
        } | null)
      : null;
    const depth = parentPost ? Math.min(20, parentPost.depth + 1) : 0;
    const rootId = parentPost ? (parentPost.rootId ?? parentPost._id) : null;
    const createdAt = new Date(now - fixture.hoursAgo * 60 * 60 * 1000);

    const post = await Post.findOneAndUpdate(
      { seedKey: fixture.seedKey },
      {
        $set: {
          seedKey: fixture.seedKey,
          authorId: byName(fixture.author),
          content: fixture.content,
          parentId,
          rootId,
          quoteOfId,
          depth,
          topicSlugs: fixture.topics ?? [],
          altText: fixture.altText ?? "",
          spoiler: fixture.spoiler ?? false,
          poll: fixture.poll
            ? {
                options: fixture.poll.options,
                voteCounts: fixture.poll.options.map(() => 0),
                endsAt: new Date(createdAt.getTime() + fixture.poll.durationHours * 60 * 60 * 1000),
                totalVotes: 0,
              }
            : null,
          hidden: fixture.hidden ?? false,
        },
        $setOnInsert: {
          likeCount: 0,
          replyCount: 0,
          repostCount: 0,
          quoteCount: 0,
          viewCount: 0,
          createdAt,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
    postIds.set(fixture.seedKey, post._id);
  }

  // Story arc for #buildinpublic
  for (let i = 0; i < arcOrder.length; i++) {
    const key = arcOrder[i];
    await TopicPost.findOneAndUpdate(
      { seedKey: `topicpost-buildinpublic-${key}` },
      {
        $set: {
          seedKey: `topicpost-buildinpublic-${key}`,
          topicSlug: "buildinpublic",
          postId: postIds.get(key)!,
          position: i,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  // Follows: a believable graph (nova follows most; wren follows few)
  const followPairs: [string, string][] = [
    ["nova_builds", "mira_codes"], ["nova_builds", "eli_ships"], ["nova_builds", "ada_writes"],
    ["nova_builds", "zara_codes"], ["nova_builds", "ren_eats"], ["nova_builds", "june_grows"],
    ["nova_builds", "noor_ops"], ["nova_builds", "cleo_story"], ["nova_builds", "ivy_data"],
    ["mira_codes", "nova_builds"], ["mira_codes", "lena_draws"], ["mira_codes", "ada_writes"],
    ["eli_ships", "nova_builds"], ["eli_ships", "noor_ops"], ["eli_ships", "ivy_data"],
    ["noor_ops", "eli_ships"], ["noor_ops", "nova_builds"],
    ["ada_writes", "theo_reads"], ["ada_writes", "cleo_story"], ["ada_writes", "nova_builds"],
    ["cleo_story", "ada_writes"], ["cleo_story", "marco_films"],
    ["ren_eats", "june_grows"], ["ren_eats", "priya_moves"],
    ["ivy_data", "eli_ships"], ["ivy_data", "nova_builds"],
    ["theo_reads", "ada_writes"], ["theo_reads", "sam_teaches"],
    ["priya_moves", "finn_wanders"], ["priya_moves", "ren_eats"],
    ["marco_films", "cleo_story"], ["marco_films", "omar_sounds"],
    ["june_grows", "ren_eats"], ["june_grows", "finn_wanders"],
    ["omar_sounds", "marco_films"], ["omar_sounds", "wren_private"],
    ["lena_draws", "mira_codes"], ["lena_draws", "cleo_story"],
    ["sam_teaches", "theo_reads"], ["sam_teaches", "zara_codes"],
    ["zara_codes", "nova_builds"], ["zara_codes", "sam_teaches"],
    ["finn_wanders", "priya_moves"], ["finn_wanders", "june_grows"],
    ["wren_private", "omar_sounds"], ["wren_private", "nova_builds"],
  ];
  for (const [follower, following] of followPairs) {
    await Follow.findOneAndUpdate(
      { seedKey: `follow-${follower}-${following}` },
      {
        $set: {
          seedKey: `follow-${follower}-${following}`,
          followerId: byName(follower),
          followingId: byName(following),
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  // Likes: deterministic spread
  const likePlan: [string, string][] = [
    ["mira_codes", "post-arc-1"], ["eli_ships", "post-arc-1"], ["zara_codes", "post-arc-1"],
    ["nova_builds", "post-arc-5"], ["eli_ships", "post-arc-4"], ["mira_codes", "post-arc-4"],
    ["june_grows", "post-ramen-1"], ["marco_films", "post-ramen-1"], ["priya_moves", "post-ramen-1"],
    ["ren_eats", "post-ramen-2"], ["priya_moves", "post-ramen-6"],
    ["lena_draws", "post-design-1"], ["cleo_story", "post-design-1"], ["nova_builds", "post-design-1"],
    ["ada_writes", "post-books-1"], ["sam_teaches", "post-books-1"],
    ["finn_wanders", "post-run-1"], ["priya_moves", "post-run-2"],
    ["ren_eats", "post-garden-1"], ["june_grows", "post-garden-2"],
    ["marco_films", "post-audio-1"], ["omar_sounds", "post-audio-2"],
    ["zara_codes", "post-teach-1"], ["noor_ops", "post-data-1"], ["ivy_data", "post-data-2"],
    ["cleo_story", "post-essay-1"], ["ada_writes", "post-essay-2"],
    ["lena_draws", "post-film-1"], ["marco_films", "post-film-2"],
    ["mira_codes", "post-draw-1"], ["lena_draws", "post-draw-2"],
    ["omar_sounds", "post-night-1"], ["ada_writes", "post-spoiler-1"],
    ["cleo_story", "post-quote-src"], ["nova_builds", "post-quote-src"],
    ["eli_ships", "post-ops-1"], ["noor_ops", "post-ops-2"],
    ["nova_builds", "post-hello-1"], ["zara_codes", "post-hello-2"],
    ["sam_teaches", "post-fresh-1"], ["mira_codes", "post-fresh-2"],
    ["eli_ships", "post-fresh-3"], ["zara_codes", "post-fresh-3"], ["mira_codes", "post-fresh-3"],
  ];
  for (const [user, postKey] of likePlan) {
    await Like.findOneAndUpdate(
      { seedKey: `like-${user}-${postKey}` },
      {
        $set: {
          seedKey: `like-${user}-${postKey}`,
          userId: byName(user),
          postId: postIds.get(postKey)!,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  // Reposts
  const repostPlan: [string, string][] = [
    ["mira_codes", "post-arc-8"],
    ["zara_codes", "post-arc-6"],
    ["cleo_story", "post-quote-src"],
    ["nova_builds", "post-quote-src"],
    ["eli_ships", "post-design-3"],
    ["ada_writes", "post-essay-1"],
    ["finn_wanders", "post-run-4"],
    ["sam_teaches", "post-teach-1"],
  ];
  for (const [user, postKey] of repostPlan) {
    await Repost.findOneAndUpdate(
      { seedKey: `repost-${user}-${postKey}` },
      {
        $set: {
          seedKey: `repost-${user}-${postKey}`,
          userId: byName(user),
          postId: postIds.get(postKey)!,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  // Notifications for nova (demo account): a few likes/replies/follows/mentions
  const notifPlan: { actor: string; type: string; postKey?: string; hoursAgo: number }[] = [
    { actor: "mira_codes", type: "like", postKey: "post-arc-1", hoursAgo: 90 },
    { actor: "eli_ships", type: "reply", postKey: "post-arc-3", hoursAgo: 78 },
    { actor: "zara_codes", type: "follow", hoursAgo: 30 },
    { actor: "mira_codes", type: "mention", postKey: "post-fresh-1", hoursAgo: 3 },
    { actor: "eli_ships", type: "like", postKey: "post-fresh-3", hoursAgo: 1 },
  ];
  for (let i = 0; i < notifPlan.length; i++) {
    const n = notifPlan[i];
    const seedKey = `notif-nova-${n.type}-${n.actor}-${i}`;
    await Notification.findOneAndUpdate(
      { seedKey },
      {
        $set: {
          seedKey,
          userId: byName("nova_builds"),
          actorId: byName(n.actor),
          type: n.type,
          postId: n.postKey ? postIds.get(n.postKey)! : null,
          read: false,
        },
        $setOnInsert: { createdAt: new Date(now - n.hoursAgo * 60 * 60 * 1000) },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  // Poll votes: a believable spread on the live poll + frozen votes on the expired one
  const pollVotePlan: [string, string, number][] = [
    ["mira_codes", "post-poll-live", 0],
    ["eli_ships", "post-poll-live", 0],
    ["zara_codes", "post-poll-live", 1],
    ["ada_writes", "post-poll-live", 2],
    ["nova_builds", "post-poll-expired", 0],
    ["lena_draws", "post-poll-expired", 0],
    ["cleo_story", "post-poll-expired", 1],
    ["mira_codes", "post-poll-expired", 0],
  ];
  for (const [user, postKey, optionIndex] of pollVotePlan) {
    await PollVote.findOneAndUpdate(
      { seedKey: `pollvote-${user}-${postKey}` },
      {
        $set: {
          seedKey: `pollvote-${user}-${postKey}`,
          userId: byName(user),
          postId: postIds.get(postKey)!,
          optionIndex,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }
  for (const postKey of ["post-poll-live", "post-poll-expired"]) {
    const pid = postIds.get(postKey)!;
    const post = (await Post.findById(pid).select("poll").lean()) as { poll: { options: string[] } } | null;
    if (!post?.poll) continue;
    const rows = await PollVote.find({ postId: pid }).select("optionIndex").lean();
    const counts = post.poll.options.map(() => 0);
    for (const row of rows) counts[row.optionIndex] = (counts[row.optionIndex] ?? 0) + 1;
    await Post.findByIdAndUpdate(pid, {
      $set: { "poll.voteCounts": counts, "poll.totalVotes": rows.length },
    });
  }

  // One draft for nova so the drafts queue isn't empty on first load
  await Draft.findOneAndUpdate(
    { seedKey: "draft-nova-welcome" },
    {
      $set: {
        seedKey: "draft-nova-welcome",
        userId: byName("nova_builds"),
        content: "Draft idea: a thread about why conversation trees beat comment sections. Finish before Friday. #buildinpublic",
        parentId: null,
        quoteOfId: null,
        topicSlugs: ["buildinpublic"],
        altText: "",
        spoiler: false,
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  // --- Recompute denormalized counters (source of truth: relation collections) ---
  for (const fixture of seedUsers) {
    const uid = byName(fixture.username);
    const [followerCount, followingCount, postCount] = await Promise.all([
      Follow.countDocuments({ followingId: uid }),
      Follow.countDocuments({ followerId: uid }),
      Post.countDocuments({ authorId: uid }),
    ]);
    await User.findByIdAndUpdate(uid, { $set: { followerCount, followingCount, postCount } });
  }
  for (const fixture of seedPosts) {
    const pid = postIds.get(fixture.seedKey)!;
    const [likeCount, replyCount, repostCount, quoteCount] = await Promise.all([
      Like.countDocuments({ postId: pid }),
      Post.countDocuments({ parentId: pid }),
      Repost.countDocuments({ postId: pid }),
      Post.countDocuments({ quoteOfId: pid }),
    ]);
    const viewCount = 40 + ((fixture.seedKey.length * 37) % 400);
    await Post.findByIdAndUpdate(pid, {
      $set: { likeCount, replyCount, repostCount, quoteCount, viewCount },
    });
  }
  for (const t of seedTopics) {
    const postCount = await Post.countDocuments({ topicSlugs: t.slug });
    await Topic.findOneAndUpdate({ slug: t.slug }, { $set: { postCount } });
  }

  // --- Counts table ---
  const [users, posts, likes, reposts, follows, notifications, topics, topicPosts, drafts, pollVotes] =
    await Promise.all([
      User.countDocuments({}),
      Post.countDocuments({}),
      Like.countDocuments({}),
      Repost.countDocuments({}),
      Follow.countDocuments({}),
      Notification.countDocuments({}),
      Topic.countDocuments({}),
      TopicPost.countDocuments({}),
      Draft.countDocuments({}),
      PollVote.countDocuments({}),
    ]);
  console.log("Weave seed complete (idempotent — safe to re-run):");
  console.log(`  users:         ${users}`);
  console.log(`  posts:         ${posts}`);
  console.log(`  likes:         ${likes}`);
  console.log(`  reposts:       ${reposts}`);
  console.log(`  follows:       ${follows}`);
  console.log(`  notifications: ${notifications}`);
  console.log(`  topics:        ${topics}`);
  console.log(`  topicPosts:    ${topicPosts}`);
  console.log(`  drafts:        ${drafts}`);
  console.log(`  pollVotes:     ${pollVotes}`);
  console.log(`Demo password for all seeded accounts: ${DEMO_PASSWORD}`);
  console.log("Demo accounts: nova@weave.test (main), mira@weave.test, eli@weave.test, wren@weave.test (private)");

  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
