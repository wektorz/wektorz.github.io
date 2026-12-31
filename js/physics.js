import * as THREE from 'three';
import * as RAPIER from 'rapier';

// Rapier physics: fixed ground, a kinematic capsule around the capybara,
// and dynamic balls dropped with Space that bounce and roll.
// All tunables live in scene.json under "physics".
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();

// Mango visual: a sphere deformed into the classic mango silhouette —
// stretched along x, slightly flattened in z, with a dimple at the stem
// end. The physics collider stays a sphere of the same radius.
function makeMangoGeometry(radius) {
  const geo = new THREE.SphereGeometry(radius, 24, 16);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Elongate along the local x axis; squash z a touch.
    v.x *= 1.25;
    v.z *= 0.85;
    // Stem dimple: pull the +x tip inward where the stem sits.
    const tip = Math.max(0, v.x / (radius * 1.25) - 0.75) / 0.25;
    v.x -= tip * radius * 0.18;
    v.y *= 1 + tip * 0.1;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Mango skin: warm green-to-orange gradient with a red blush, painted on a
// small canvas so every mango shares one texture.
function makeMangoTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, '#7ba23f');   // stem end: green
  g.addColorStop(0.35, '#c9a23a'); // mid: golden
  g.addColorStop(0.7, '#e08a2e');  // body: orange
  g.addColorStop(1, '#d4562a');    // blush end: red-orange
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);
  // A few darker speckles for skin character.
  ctx.fillStyle = 'rgba(120, 70, 20, 0.18)';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 64, 1 + Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export async function createPhysicsSystem(scene, pivotPromise, reducedMotion, S, camera, onRender) {
  await RAPIER.init();
  const pivot = await pivotPromise;
  const [gx, gy, gz] = S.physics.gravity;
  const world = new RAPIER.World({ x: gx, y: gy, z: gz });
  const B = S.physics.balls;
  const EGG = S.physics.easterEgg;

  // Fixed ground plane collider (matches the visual ground disc).
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(S.ground.radius, 0.5, S.ground.radius)
      .setTranslation(0, -0.5, 0)
      .setFriction(0.8)
      .setRestitution(0.2)
  );

  // Kinematic collider matching the capybara's real shape: a convex hull
  // of points sampled off the loaded mesh, so balls rest on the back and
  // bounce off the sides instead of floating on an invisible capsule.
  // The body follows the spin pivot each step.
  const capyBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0, 0)
  );
  // Rapier's convexHull wants a flat [x, y, z, ...] array.
  world.createCollider(
    RAPIER.ColliderDesc.convexHull(new Float32Array(pivot.userData.collisionPoints)),
    capyBody
  );

  // Mango pool: grows on demand up to B.max so an idle scene allocates
  // nothing; each slot is a mesh + rigid body pair. Physics stays a sphere
  // (collider radius B.radius); the visual is a mango-shaped ellipsoid.
  const mangoGeo = makeMangoGeometry(B.radius);
  const mangoMat = new THREE.MeshStandardMaterial({ map: makeMangoTexture(), roughness: 0.5 });
  const balls = [];

  function growBall() {
    if (balls.length >= B.max) return null;
    const mesh = new THREE.Mesh(mangoGeo, mangoMat);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);
    const ball = { mesh, body: null, age: 0, active: false };
    balls.push(ball);
    return ball;
  }

  function spawnBall(x, y, z, vx, vy, vz) {
    let ball = balls.find((b) => !b.active);
    if (!ball) ball = growBall();
    if (!ball) return null; // pool exhausted at B.max
    if (ball.body) { world.removeRigidBody(ball.body); ball.body = null; }
    ball.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setLinvel(vx, vy, vz)
        .setCcdEnabled(true)
    );
    world.createCollider(
      RAPIER.ColliderDesc.ball(B.radius).setRestitution(B.restitution).setFriction(0.6),
      ball.body
    );
    ball.mesh.visible = true;
    ball.age = 0;
    ball.active = true;
    return ball;
  }

  // Slingshot: right-drag spawns a ball held at a world point (kinematic,
  // frozen mid-air); the throw system updates its position while dragging
  // and releases it with the drag velocity on lift. The easter-egg count
  // happens once per throw, at release.
  let held = null; // { ball, body }

  function holdBall(x, y, z) {
    const ball = spawnBall(x, y, z, 0, 0, 0);
    if (!ball) return null;
    ball.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    held = { ball, body: ball.body };
    return held;
  }

  function moveHeld(x, y, z) {
    if (held) held.body.setNextKinematicTranslation({ x, y, z });
  }

  function releaseHeld(vx, vy, vz) {
    if (!held) return;
    countSpawn();
    held.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    held.body.setLinvel({ x: vx, y: vy, z: vz }, true);
    held = null;
  }

  function discardHeld() {
    if (!held) return;
    world.removeRigidBody(held.body);
    held.ball.body = null;
    held.ball.active = false;
    held.ball.mesh.visible = false;
    held = null;
  }

  // Every spawned ball (drop or throw) counts toward the easter egg;
  // the count tracks attempts, not successful spawns, so a full pool
  // cannot stall it.
  let throwCount = 0;
  let eggActive = false;
  let eggDeadline = 0;
  function countSpawn() {
    throwCount++;
    if (throwCount === EGG.throwCount) eggPopup();
  }

  // Drop from above the capybara with a little random offset (Space).
  function dropBall() {
    countSpawn();
    const x = (Math.random() - 0.5) * 1.2;
    const z = (Math.random() - 0.5) * 1.2;
    spawnBall(x, B.dropHeight, z,
      (Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5);
  }

  // Throw a ball from a world-space origin along a direction with speed.
  function throwBall(origin, dir, speed) {
    countSpawn();
    spawnBall(origin.x, origin.y, origin.z, dir.x * speed, dir.y * speed, dir.z * speed);
  }

  // Drop a ball at rest at a world point (tap on touch devices).
  function dropAt(x, y, z) {
    countSpawn();
    return spawnBall(x, y, z, 0, 0, 0);
  }

  // Easter egg: 100 spawned balls earns a speech-bubble sprite above the
  // capybara's head. It lives in the scene for EGG.popupMs, bobbing and
  // facing the camera, then despawns. No DOM, no per-frame hooks.
  function eggPopup() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = '700 64px system-ui, sans-serif';
    ctx.font = font;
    const text = EGG.message;
    const pad = 48;
    canvas.width = Math.ceil(ctx.measureText(text).width) + pad * 2;
    canvas.height = 160;
    // Rounded speech bubble.
    ctx.font = font;
    ctx.fillStyle = 'rgba(28, 22, 20, 0.92)';
    ctx.strokeStyle = 'rgba(240, 232, 224, 0.5)';
    ctx.lineWidth = 4;
    const r = 40;
    ctx.beginPath();
    ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 40, r);
    ctx.fill();
    ctx.stroke();
    // Tail.
    ctx.beginPath();
    ctx.moveTo(canvas.width * 0.3, canvas.height - 40);
    ctx.lineTo(canvas.width * 0.3 - 24, canvas.height - 4);
    ctx.lineTo(canvas.width * 0.3 + 24, canvas.height - 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0e8e0';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, pad, (canvas.height - 40) / 2 + 4);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(material);
    const scale = 0.001; // world units per canvas pixel
    sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
    sprite.position.set(0, 1.6, 0); // above the head, in pivot space
    pivot.add(sprite);
    window.__eggSprite = sprite;

    const born = performance.now();
    eggActive = true;
    eggDeadline = born + EGG.popupMs;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); dropBall(); }
  });

  // Debug hook for headless verification; harmless in production.
  window.__physicsDebug = { balls, world, capyBody, throwBall, holdBall, moveHeld, releaseHeld, get throws() { return throwCount; }, get held() { return held; } };

  const system = function physicsSystem(simDt) {
    const frozen = reducedMotion.matches;

    // Egg sprite: despawn when its lifetime expires.
    if (eggActive && performance.now() > eggDeadline) {
      eggActive = false;
      const sprite = window.__eggSprite;
      if (sprite) {
        pivot.remove(sprite);
        sprite.material.map?.dispose();
        sprite.material.dispose();
        window.__eggSprite = null;
      }
    }

    // Keep the capybara hull synced with the spinning pivot: same
    // position and Y rotation as the visual pivot.
    capyBody.setNextKinematicTranslation({ x: pivot.position.x, y: pivot.position.y, z: pivot.position.z });
    _q.setFromAxisAngle(UP, pivot.rotation.y);
    capyBody.setNextKinematicRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w });

    // Step even when motion is reduced: thrown balls must still interact
    // with the world. Only aging/recycling is frozen.
    world.step();

    for (const ball of balls) {
      if (!ball.active) continue;
      if (!frozen) {
        ball.age += simDt;
        if (ball.age > B.lifetime || ball.body.translation().y < -5) {
          ball.active = false;
          ball.mesh.visible = false;
          world.removeRigidBody(ball.body);
          ball.body = null;
          continue;
        }
      }
      const t = ball.body.translation();
      const r = ball.body.rotation();
      ball.mesh.position.set(t.x, t.y, t.z);
      ball.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  };

  // The throw system consumes this via physics.throwBall / holdBall / dropAt.
  system.throwBall = throwBall;
  system.holdBall = holdBall;
  system.dropAt = dropAt;
  system.moveHeld = moveHeld;
  system.releaseHeld = releaseHeld;
  system.discardHeld = discardHeld;
  return system;
}