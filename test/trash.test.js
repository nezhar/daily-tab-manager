const test = require("node:test");
const assert = require("node:assert/strict");

const {
  takeTabs,
  moveToTrash,
  restoreFromTrash,
  getDeletedCollections,
  removeUnused,
} = require("../trash.js");

const DAY = "2026-06-06";
const tab = (title, timestamp) => ({
  title,
  url: `https://${title.toLowerCase()}.example`,
  timestamp,
});

const [ALPHA, BETA, GAMMA] = [tab("Alpha", 1), tab("Beta", 1), tab("Gamma", 2)];

test("moves a collection to the trash and restores it unchanged", () => {
  const tabsByDay = { [DAY]: [ALPHA, BETA, GAMMA] };
  const trashByDay = {};

  moveToTrash(tabsByDay, trashByDay, 1000, DAY, 1);
  assert.deepEqual(tabsByDay, { [DAY]: [GAMMA] });
  assert.deepEqual(trashByDay, {
    [DAY]: [
      { ...ALPHA, deletedAt: 1000, position: 0 },
      { ...BETA, deletedAt: 1000, position: 1 },
    ],
  });

  restoreFromTrash(tabsByDay, trashByDay, DAY, 1);
  assert.deepEqual(tabsByDay, { [DAY]: [GAMMA, ALPHA, BETA] });
  assert.deepEqual(trashByDay, {});
});

test("moves and restores a single tab of a collection", () => {
  const tabsByDay = { [DAY]: [ALPHA, BETA] };
  const trashByDay = {};

  moveToTrash(tabsByDay, trashByDay, 1000, DAY, 1, BETA.url);
  assert.deepEqual(tabsByDay, { [DAY]: [ALPHA] });
  assert.deepEqual(trashByDay, {
    [DAY]: [{ ...BETA, deletedAt: 1000, position: 1 }],
  });

  restoreFromTrash(tabsByDay, trashByDay, DAY, 1, BETA.url);
  assert.deepEqual(tabsByDay, { [DAY]: [ALPHA, BETA] });
  assert.deepEqual(trashByDay, {});
});

test("restores tabs to their original position", () => {
  const collection = ["A", "B", "C", "D", "E"].map((title) => tab(title, 1));
  const tabsByDay = { [DAY]: [...collection] };
  const trashByDay = {};
  const getTitles = () => tabsByDay[DAY].map(({ title }) => title).join("");

  moveToTrash(tabsByDay, trashByDay, 1000, DAY, 1, collection[2].url);
  restoreFromTrash(tabsByDay, trashByDay, DAY, 1, collection[2].url);
  assert.equal(getTitles(), "ABCDE");

  // Delete single tabs first, then the rest of the collection
  moveToTrash(tabsByDay, trashByDay, 2000, DAY, 1, collection[1].url);
  moveToTrash(tabsByDay, trashByDay, 3000, DAY, 1, collection[3].url);
  assert.equal(getTitles(), "ACE");
  moveToTrash(tabsByDay, trashByDay, 4000, DAY, 1);
  assert.deepEqual(tabsByDay, {});

  restoreFromTrash(tabsByDay, trashByDay, DAY, 1);
  assert.equal(getTitles(), "ABCDE");
  assert.deepEqual(tabsByDay, { [DAY]: collection });
});

test("removes a day with its last tab and brings it back on restore", () => {
  const tabsByDay = { [DAY]: [ALPHA] };
  const trashByDay = {};

  moveToTrash(tabsByDay, trashByDay, 1000, DAY, 1, ALPHA.url);
  assert.deepEqual(tabsByDay, {});

  restoreFromTrash(tabsByDay, trashByDay, DAY, 1, ALPHA.url);
  assert.deepEqual(tabsByDay, { [DAY]: [ALPHA] });
});

test("handles older tabs without a timestamp", () => {
  const olderTab = { title: "Older", url: "https://older.example" };
  const tabsByDay = { [DAY]: [olderTab, ALPHA] };
  const trashByDay = {};

  moveToTrash(tabsByDay, trashByDay, 1000, DAY, 0);
  assert.deepEqual(tabsByDay, { [DAY]: [ALPHA] });
  assert.equal(getDeletedCollections(trashByDay)[0].timestamp, 0);

  restoreFromTrash(tabsByDay, trashByDay, DAY, 0);
  assert.deepEqual(tabsByDay, { [DAY]: [ALPHA, olderTab] });
});

test("ignores collections that do not exist", () => {
  const tabsByDay = { [DAY]: [ALPHA] };
  const trashByDay = {};

  moveToTrash(tabsByDay, trashByDay, 1000, DAY, 9);
  moveToTrash(tabsByDay, trashByDay, 1000, "2026-01-01", 1);
  restoreFromTrash(tabsByDay, trashByDay, DAY, 1);
  assert.deepEqual(takeTabs(trashByDay, DAY, 1), []);
  assert.deepEqual(tabsByDay, { [DAY]: [ALPHA] });
  assert.deepEqual(trashByDay, {});
});

test("lists deleted collections with the most recently deleted first", () => {
  const trashByDay = {
    "2026-06-06": [
      { ...ALPHA, deletedAt: 1000 },
      { ...GAMMA, deletedAt: 2000 },
      { ...BETA, deletedAt: 3000 },
    ],
    "2024-01-01": [{ ...ALPHA, deletedAt: 2500 }],
  };

  assert.deepEqual(
    getDeletedCollections(trashByDay).map(
      ({ day, timestamp, deletedAt, tabs }) => [
        day,
        timestamp,
        deletedAt,
        tabs.length,
      ]
    ),
    [
      ["2026-06-06", 1, 3000, 2],
      ["2024-01-01", 1, 2500, 1],
      ["2026-06-06", 2, 2000, 1],
    ]
  );
});

test("keeps names of collections that are saved or in the trash", () => {
  const names = {
    [`${DAY}-1`]: "Saved",
    [`${DAY}-2`]: "In the trash",
    [`${DAY}-3`]: "Gone",
  };

  removeUnused(names, { [DAY]: [ALPHA] }, { [DAY]: [GAMMA] });
  assert.deepEqual(names, {
    [`${DAY}-1`]: "Saved",
    [`${DAY}-2`]: "In the trash",
  });
});
