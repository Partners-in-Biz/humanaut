import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const data = JSON.parse(readFileSync(new URL("../resources/lessons.json", import.meta.url), "utf8"));
const lessons = data.lessons;
assert.equal(lessons.length, 10);

const banned = [
  "/workspace/",
  "scripts/build_visuals",
  "SAST",
  "stean_wyk",
  "@",
  "activity-",
  "First comment",
  "10:00",
  "09:00",
  "POST-READY"
];

const slugs = new Set();
for (const lesson of lessons) {
  assert.match(lesson.slug, /^[a-z0-9-]+$/);
  assert.equal(slugs.has(lesson.slug), false);
  slugs.add(lesson.slug);
  assert.match(lesson.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(lesson.title.length > 12);
  assert.ok(lesson.paragraphs.length >= 2);
  const blob = JSON.stringify(lesson);
  for (const word of banned) {
    assert.equal(blob.includes(word), false, `${lesson.slug} contains ${word}`);
  }
  assert.equal(lesson.paragraphs[0].startsWith(lesson.title.replace(/\.$/, "")) || lesson.paragraphs.join("\n").includes(lesson.title.replace(/\.$/, "")), true);
}

const joined = lessons.map((lesson) => lesson.paragraphs.join("\n")).join("\n");
assert.match(joined, /I approve the words before I ask for the image/);
assert.match(joined, /We keep image generation behind copy approval/);
assert.match(joined, /Lighthouse lab test on 23 Oct/);
assert.match(joined, /largest contentful paint of 3\.1 seconds/);
assert.match(joined, /Messages sent\. Connections accepted\. Replies\. Calls booked/);
assert.match(joined, /label it unknown/);
assert.match(joined, /Does each image match the spoken line/);
assert.match(joined, /This is a practical review checklist\. We have no watch-time/);
assert.match(joined, /I won't promise a 10x result I can't verify/);
assert.match(joined, /We won't attach a 10x promise/);
assert.match(joined, /https:\/\/humanaut\.notion\.site\/Build-your-AI-team-3fe58b0de70981f68672e7cba24e29e4/);
assert.match(joined, /https:\/\/humanautai\.com\/blog\/build-your-ai-team/);

console.log("lessons ok");
