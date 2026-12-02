import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, Vector3 } from "three";

// The 3DS keyframes lost the motion of the original actions, so the viewer
// uses the 3DS for the mesh and the biped only and the actions are posed here,
// after the 2005 SWF the lizard came from. Each action is a few poses on a
// timeline; the poses are eased into smooth curves and baked into a clip.
export const FPS = 25;

// Joints that move together, with the share of the group's turn each takes.
// Angles are in degrees about the model's axes at rest: x pitches (positive
// leans forward and looks down), z turns (positive towards the lizard's left,
// +x) and y rolls. The model faces -y with +z up.
const GROUPS = {
  spine: [["Bip01 Spin", 0.2], ["Bip01 Spi0", 0.3], ["Bip01 Spi1", 0.3], ["Bip01 Neck", 0.2]],
  neck: [["Bip01 Nec0", 0.5], ["Bip01 Nec1", 0.5]],
  head: [["Bip01 Head", 1]],
  jaw: [["Bip01 Bott", 1]],
  // The tail bends more towards the tip, so it curls instead of swinging stiff.
  tail: [["Bip01 Tail", 0.06], ["Bip01 Tai0", 0.1], ["Bip01 Tai1", 0.14], ["Bip01 Tai2", 0.2], ["Bip01 Tai3", 0.24], ["Bip01 Tai4", 0.26]],
  // Only the end of the tail rolls up, tightest at the tip.
  curl: [["Bip01 Tai1", 0.1], ["Bip01 Tai2", 0.2], ["Bip01 Tai3", 0.3], ["Bip01 Tai4", 0.4]],
};

// Hands and feet stay where they grip the perch: after each pose, a two-bone
// solve bends the elbow or knee so the hand or foot lands back on its rest
// position and orientation. The arms are almost straight at rest, so first the
// collarbone swings the shoulder back within reach of the hand.
const LIMBS = [
  ["Bip01 L Cl", "Bip01 L Up", "Bip01 L Fo", "Bip01 L Ha"],
  ["Bip01 R Cl", "Bip01 R Up", "Bip01 R Fo", "Bip01 R Ha"],
  [null, "Bip01 L Th", "Bip01 L Ca", "Bip01 L F5"],
  [null, "Bip01 R Th", "Bip01 R Ca", "Bip01 R F5"],
];

// Each pose sets [pitch, turn, roll] for the groups it names; groups it leaves
// out go back to rest. `flick` is when, in seconds, the tongue shoots out.
// The strikes are named for where the tongue goes, like the scenes in the
// original archive (lizard_multi_T_R, T_C, B_C, L_L and eat).
export const ACTIONS = [
  {
    name: "Strike up right",
    flick: 0.44,
    keys: [
      [0, {}],
      [0.36, { spine: [-6, 0, 0], neck: [-22, 0, 0], head: [-18, 0, 0], tail: [-4, 0, 0] }],
      [0.48, { spine: [-8, 0, 0], neck: [-24, 0, 0], head: [-20, 0, 0], jaw: [10, 0, 0], tail: [-6, 0, 0] }],
      [0.96, { spine: [-8, 0, 0], neck: [-24, 0, 0], head: [-20, 0, 0], jaw: [10, 0, 0], tail: [-6, 0, 0] }],
      [1.6, {}],
    ],
  },
  {
    name: "Strike up",
    flick: 0.56,
    keys: [
      [0, {}],
      [0.48, { spine: [-14, 0, 0], neck: [-34, 0, 0], head: [-34, 0, 0], tail: [6, 0, 0] }],
      [0.6, { spine: [-16, 0, 0], neck: [-36, 0, 0], head: [-36, 0, 0], jaw: [12, 0, 0], tail: [8, 0, 0] }],
      [1.08, { spine: [-16, 0, 0], neck: [-36, 0, 0], head: [-36, 0, 0], jaw: [12, 0, 0], tail: [8, 0, 0] }],
      [1.8, {}],
    ],
  },
  {
    name: "Lean and strike down",
    flick: 0.72,
    keys: [
      [0, {}],
      [0.6, { spine: [40, 0, 0], neck: [-6, 0, 0], head: [-4, 0, 0], tail: [36, 0, 0] }],
      [0.76, { spine: [42, 0, 0], neck: [-6, 0, 0], head: [-2, 0, 0], jaw: [12, 0, 0], tail: [40, 0, 0] }],
      [1.3, { spine: [42, 0, 0], neck: [-6, 0, 0], head: [-2, 0, 0], jaw: [12, 0, 0], tail: [40, 0, 0] }],
      [2.1, {}],
    ],
  },
  {
    name: "Turn and strike back",
    flick: 0.76,
    keys: [
      [0, {}],
      [0.64, { spine: [0, 30, 0], neck: [-6, 46, 0], head: [-6, 44, 0], tail: [0, -24, 0] }],
      [0.8, { spine: [0, 32, 0], neck: [-8, 50, 0], head: [-8, 48, 0], jaw: [10, 0, 0], tail: [0, -26, 0] }],
      [1.32, { spine: [0, 32, 0], neck: [-8, 50, 0], head: [-8, 48, 0], jaw: [10, 0, 0], tail: [0, -26, 0] }],
      [2.12, {}],
    ],
  },
  {
    name: "Tail curl",
    keys: [
      [0, {}],
      [0.8, { tail: [-30, 0, 0], curl: [140, 0, 0], head: [6, 8, 0] }],
      [1.5, { tail: [-36, 6, 0], curl: [280, 0, 0], head: [8, 10, 0] }],
      [2.2, { tail: [-36, 6, 0], curl: [280, 0, 0], head: [6, 6, 0] }],
      [3.2, {}],
    ],
  },
  {
    name: "Eat",
    keys: [
      [0, {}],
      [0.3, { neck: [8, 0, 0], head: [14, 0, 0], jaw: [16, 0, 0] }],
      [0.5, { neck: [4, 0, 0], head: [6, 0, 0], jaw: [0, 0, 0] }],
      [0.7, { neck: [8, 0, 0], head: [14, 0, 0], jaw: [14, 0, 0] }],
      [0.9, { neck: [4, 0, 0], head: [6, 0, 0], jaw: [0, 0, 0] }],
      [1.1, { neck: [8, 0, 0], head: [14, 0, 0], jaw: [12, 0, 0] }],
      [1.3, { neck: [3, 0, 0], head: [4, 0, 0], jaw: [0, 0, 0] }],
      // Swallow: the head lifts and the neck stretches.
      [1.7, { spine: [-4, 0, 0], neck: [-14, 0, 0], head: [-10, 0, 0] }],
      [2.4, {}],
    ],
  },
];

// Between actions the lizard breathes: the chest swells and the tail sways.
export const IDLE = {
  name: "Breathe",
  keys: [
    [0, {}],
    [0.8, { spine: [-3, 0, 0], neck: [2, 0, 0], tail: [0, 4, 0] }],
    [1.6, {}],
  ],
};

// Hermite curve through the keys, with Catmull-Rom slopes inside and zero
// slope at both ends, so an action leaves rest and lands back on it gently.
function curve(times, values, t) {
  const last = times.length - 1;
  if (t <= times[0]) return values[0];
  if (t >= times[last]) return values[last];
  let i = 0;
  while (times[i + 1] < t) i += 1;
  const slope = (k) => {
    if (k === 0 || k === last) return 0;
    // A held value (two equal neighbours) keeps a flat slope, so holds stay still.
    if ((values[k] - values[k - 1]) * (values[k + 1] - values[k]) <= 0) return 0;
    return (values[k + 1] - values[k - 1]) / (times[k + 1] - times[k - 1]);
  };
  const h = times[i + 1] - times[i];
  const s = (t - times[i]) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * values[i] +
    (s3 - 2 * s2 + s) * h * slope(i) +
    (-2 * s3 + 3 * s2) * values[i + 1] +
    (s3 - s2) * h * slope(i + 1)
  );
}

// The group angles of an action at time t, as { group: [pitch, turn, roll] }.
export function anglesAt(action, t) {
  const times = action.keys.map(([time]) => time);
  const angles = {};
  Object.keys(GROUPS).forEach((group) => {
    angles[group] = [0, 1, 2].map((axis) =>
      curve(
        times,
        action.keys.map(([, pose]) => pose[group]?.[axis] ?? 0),
        t,
      ),
    );
  });
  return angles;
}

const DEG = Math.PI / 180;

function worldQuaternion(bone, root) {
  const q = new Quaternion();
  let node = bone;
  while (node && node !== root) {
    q.premultiply(node.quaternion);
    node = node.parent;
  }
  return q;
}

// Turn a bone by `turn`, given in the model's axes, about its own joint.
function turnInModel(bone, turn, parentRest) {
  const local = parentRest.clone().invert().multiply(turn).multiply(parentRest);
  bone.quaternion.premultiply(local);
}

// Turn the shoulder's collarbone so the shoulder is no farther from the hand
// than at rest.
function reachWith(collar, upper, root, target) {
  const c = collar.getWorldPosition(new Vector3());
  const s = upper.getWorldPosition(new Vector3());
  const r = s.distanceTo(c);
  const d = target.position.distanceTo(c);
  const toShoulder = s.clone().sub(c);
  const toTarget = target.position.clone().sub(c);
  const axis = toShoulder.clone().cross(toTarget);
  if (axis.lengthSq() < 1e-10) return;
  const want = Math.acos(Math.min(1, Math.max(-1, (r * r + d * d - target.reach * target.reach) / (2 * r * d))));
  const now = toShoulder.angleTo(toTarget);
  if (now <= want) return;
  turnWorld(collar, new Quaternion().setFromAxisAngle(axis.normalize(), now - want));
  root.updateMatrixWorld(true);
}

function solveLimb(limb, root, target) {
  const [collar, upper, lower, end] = limb;
  root.updateMatrixWorld(true);
  if (end.getWorldPosition(new Vector3()).distanceTo(target.position) < 1e-4) return;
  if (collar) reachWith(collar, upper, root, target);
  const s = new Vector3();
  const e = new Vector3();
  const w = new Vector3();
  upper.getWorldPosition(s);
  lower.getWorldPosition(e);
  end.getWorldPosition(w);
  const a = s.distanceTo(e);
  const b = e.distanceTo(w);
  const c = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, s.distanceTo(target.position)));
  const toUpper = s.clone().sub(e);
  const toEnd = w.clone().sub(e);
  const axis = toUpper.clone().cross(toEnd);
  if (axis.lengthSq() > 1e-10) {
    // Open or close the elbow or knee until the limb spans the distance.
    axis.normalize();
    const now = toUpper.angleTo(toEnd);
    const want = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - c * c) / (2 * a * b))));
    turnWorld(lower, new Quaternion().setFromAxisAngle(axis, want - now));
    root.updateMatrixWorld(true);
    end.getWorldPosition(w);
  }
  // Swing the whole limb from its root joint so the end lands on the target.
  const from = w.clone().sub(s).normalize();
  const to = target.position.clone().sub(s).normalize();
  turnWorld(upper, new Quaternion().setFromUnitVectors(from, to));
  root.updateMatrixWorld(true);
  // Keep the hand or foot at its rest orientation, so its digits grip as before.
  const parent = new Quaternion();
  end.parent.getWorldQuaternion(parent);
  end.quaternion.copy(parent.invert().multiply(target.quaternion));
}

function turnWorld(bone, turn) {
  const parent = new Quaternion();
  bone.parent.getWorldQuaternion(parent);
  const local = parent.clone().invert().multiply(turn).multiply(parent);
  bone.quaternion.premultiply(local);
}

// Bake every action into a clip of quaternion tracks, one key per frame.
export function buildActions(root, bones) {
  const byName = new Map(bones.map((bone) => [bone.name, bone]));
  const rest = new Map(bones.map((bone) => [bone, bone.quaternion.clone()]));
  root.updateMatrixWorld(true);
  const parentRest = new Map(bones.map((bone) => [bone, worldQuaternion(bone.parent, root)]));
  const limbs = LIMBS.map((names) => names.map((name) => name && byName.get(name))).filter((limb) =>
    limb.slice(1).every(Boolean),
  );
  const targets = limbs.map(([, upper, , end]) => ({
    position: end.getWorldPosition(new Vector3()),
    quaternion: end.getWorldQuaternion(new Quaternion()),
    reach: end.getWorldPosition(new Vector3()).distanceTo(upper.getWorldPosition(new Vector3())),
  }));
  const groups = Object.entries(GROUPS).map(([group, members]) => [
    group,
    members.map(([name, share]) => [byName.get(name), share]).filter(([bone]) => bone),
  ]);

  function poseAt(action, t) {
    rest.forEach((quaternion, bone) => bone.quaternion.copy(quaternion));
    const angles = anglesAt(action, t);
    groups.forEach(([group, members]) => {
      const [pitch, turn, roll] = angles[group];
      if (!pitch && !turn && !roll) return;
      members.forEach(([bone, share]) => {
        const euler = new Euler(pitch * share * DEG, roll * share * DEG, turn * share * DEG, "ZXY");
        turnInModel(bone, new Quaternion().setFromEuler(euler), parentRest.get(bone));
      });
    });
    limbs.forEach((limb, index) => solveLimb(limb, root, targets[index]));
  }

  function bake(action) {
    const frames = Math.round(action.keys[action.keys.length - 1][0] * FPS);
    const duration = frames / FPS;
    const times = [];
    const values = new Map(bones.map((bone) => [bone, []]));
    for (let frame = 0; frame <= frames; frame += 1) {
      times.push(frame / FPS);
      poseAt(action, frame / FPS);
      bones.forEach((bone) => {
        const list = values.get(bone);
        const q = bone.quaternion;
        const n = list.length;
        // Stay on the same side of the quaternion sphere so the track never spins the long way.
        const flip = n >= 4 && list[n - 4] * q.x + list[n - 3] * q.y + list[n - 2] * q.z + list[n - 1] * q.w < 0 ? -1 : 1;
        list.push(q.x * flip, q.y * flip, q.z * flip, q.w * flip);
      });
    }
    rest.forEach((quaternion, bone) => bone.quaternion.copy(quaternion));
    root.updateMatrixWorld(true);
    const tracks = bones
      .filter((bone) => values.get(bone).some((value, i) => Math.abs(value - rest.get(bone).toArray()[i % 4]) > 1e-6))
      .map((bone) => new QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, values.get(bone)));
    return { name: action.name, frames, flick: action.flick ?? null, clip: new AnimationClip(action.name, duration, tracks) };
  }

  let start = 0;
  const actions = ACTIONS.map((action) => {
    const baked = bake(action);
    const entry = { ...baked, start, end: start + baked.frames };
    start = entry.end + 1;
    return entry;
  });
  return { actions, idle: bake(IDLE) };
}
