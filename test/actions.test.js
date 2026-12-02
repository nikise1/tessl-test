import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { AnimationMixer, Vector3 } from "three";
import { FPS, anglesAt } from "../src/actions.js";
import { load3DS } from "../src/load3ds.js";

const file = new URL("../public/models/test_lizard_01.3ds", import.meta.url);
const bytes = fs.readFileSync(file);

function load() {
  return load3DS(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

function jointPositions(loaded) {
  loaded.object.updateMatrixWorld(true);
  return loaded.bones.map((bone) => bone.getWorldPosition(new Vector3()));
}

function farthest(a, b) {
  return Math.max(...a.map((point, index) => point.distanceTo(b[index])));
}

// Plays every frame of each clip and hands the joint positions to visit.
function eachFrame(loaded, visit) {
  const mixer = new AnimationMixer(loaded.object);
  [...loaded.actions, loaded.idle].forEach((entry) => {
    const action = mixer.clipAction(entry.clip);
    action.play();
    for (let frame = 0; frame <= entry.frames; frame += 1) {
      action.time = frame / FPS;
      mixer.update(0);
      visit(entry, frame, jointPositions(loaded));
    }
    action.stop();
  });
}

test("the actions are the ones the original SWF plays, at 25 fps", () => {
  const loaded = load();
  assert.equal(FPS, 25);
  assert.deepEqual(
    loaded.actions.map(({ name }) => name),
    ["Strike up right", "Strike up", "Lean and strike down", "Turn and strike back", "Tail curl", "Eat"],
  );
  let next = 0;
  loaded.actions.forEach(({ name, start, end, frames, clip }) => {
    assert.equal(start, next, name);
    assert.equal(end - start, frames, name);
    assert.ok(Math.abs(clip.duration - frames / FPS) < 1e-9, name);
    next = end + 1;
  });
  assert.deepEqual(loaded.meta.actions, loaded.actions.map(({ name, start, end }) => ({ name, start, end })));
});

test("the strikes flick the tongue while the head is turned", () => {
  const loaded = load();
  loaded.actions
    .filter(({ name }) => name.startsWith("Strike") || name.includes("strike"))
    .forEach(({ name, flick, clip }) => {
      assert.ok(flick > 0 && flick < clip.duration, `${name} flicks at ${flick}`);
    });
  assert.equal(loaded.actions.find(({ name }) => name === "Eat").flick, null);
});

test("every action and the breathing start and end at rest", () => {
  const loaded = load();
  const rest = jointPositions(loaded);
  eachFrame(loaded, (entry, frame, joints) => {
    if (frame !== 0 && frame !== entry.frames) return;
    const off = farthest(joints, rest);
    assert.ok(off < 1e-3, `${entry.name} frame ${frame} is ${off.toFixed(3)} off rest`);
  });
});

test("hands and feet stay where they grip the perch", () => {
  const loaded = load();
  const rest = jointPositions(loaded);
  const grips = ["Bip01 L Ha", "Bip01 R Ha", "Bip01 L F5", "Bip01 R F5", "Bip01 L F4", "Bip01 R T4"].map((name) =>
    loaded.bones.findIndex((bone) => bone.name === name),
  );
  grips.forEach((index) => assert.ok(index >= 0));
  eachFrame(loaded, (entry, frame, joints) => {
    grips.forEach((index) => {
      const slip = joints[index].distanceTo(rest[index]);
      assert.ok(slip < 0.05, `${entry.name} frame ${frame}: ${loaded.bones[index].name} slid ${slip.toFixed(2)}`);
    });
  });
});

test("the lizard stays on its perch: the root never moves", () => {
  const loaded = load();
  const rest = jointPositions(loaded);
  const root = loaded.bones.findIndex((bone) => bone.name === "Bip01");
  const pelvis = loaded.bones.findIndex((bone) => bone.name === "Bip01 Pelv");
  eachFrame(loaded, (entry, frame, joints) => {
    assert.ok(joints[root].distanceTo(rest[root]) < 1e-6, `${entry.name} frame ${frame}`);
    assert.ok(joints[pelvis].distanceTo(rest[pelvis]) < 1e-6, `${entry.name} frame ${frame}`);
  });
});

test("every action moves smoothly, with no snaps between frames", () => {
  const loaded = load();
  const previous = new Map();
  eachFrame(loaded, (entry, frame, joints) => {
    if (frame > 0) {
      const step = farthest(joints, previous.get(entry));
      assert.ok(step < 30, `${entry.name} jumps ${step.toFixed(1)} at frame ${frame}`);
    }
    previous.set(entry, joints);
  });
});

test("each action visibly moves the head or the tail", () => {
  const loaded = load();
  const rest = jointPositions(loaded);
  const head = loaded.bones.findIndex((bone) => bone.name === "Bip01 Head");
  const tail = loaded.bones.findIndex((bone) => bone.name === "Bip01 Tai4");
  const most = new Map();
  eachFrame(loaded, (entry, frame, joints) => {
    const moved = Math.max(joints[head].distanceTo(rest[head]), joints[tail].distanceTo(rest[tail]));
    most.set(entry.name, Math.max(most.get(entry.name) ?? 0, moved));
  });
  loaded.actions.forEach(({ name }) => assert.ok(most.get(name) > 20, `${name} moves ${most.get(name).toFixed(1)}`));
});

test("a held pose stays still between its keys", () => {
  const action = {
    keys: [
      [0, {}],
      [1, { neck: [20, 0, 0] }],
      [2, { neck: [20, 0, 0] }],
      [3, {}],
    ],
  };
  for (const t of [1, 1.25, 1.5, 1.75, 2]) {
    assert.ok(Math.abs(anglesAt(action, t).neck[0] - 20) < 1e-9, `t ${t}`);
  }
  assert.equal(anglesAt(action, 0).neck[0], 0);
  assert.equal(anglesAt(action, 3).neck[0], 0);
  const rising = anglesAt(action, 0.5).neck[0];
  assert.ok(rising > 0 && rising < 20, `halfway in is ${rising}`);
});
