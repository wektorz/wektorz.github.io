import * as THREE from 'three';
import * as RAPIER from 'rapier';

// Rapier physics: fixed ground, a kinematic capsule around the capybara,
// and dynamic balls dropped with Space that bounce and roll.
// All tunables live in scene.json under "physics".
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();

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

  // Ball pool: grows on demand up to B.max so an idle scene allocates
  // nothing; each slot is a mesh + rigid body pair.
  const ballGeo = new THREE.SphereGeometry(B.radius, 20, 14);
  const ballMat = new THREE.MeshStandardMaterial({ color: B.color, roughness: 0.55 });
  const balls = [];

  function growBall() {
    if (balls.length >= B.max) return null;
    const mesh = new THREE.Mesh(ballGeo, ballMat);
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

  // Every spawned ball (drop or throw) counts toward the easter egg;
  // the count tracks attempts, not successful spawns, so a full pool
  // cannot stall it.
  let throwCount = 0;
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

  // Easter egg: 100 throws earns a speech bubble beside the capybara's
  // head that tracks it on screen for EGG.popupMs, then fades out.
  const _bubblePos = new THREE.Vector3();
  function eggPopup() {
    const el = document.createElement('div');
    el.className = 'egg-popup';
    el.textContent = EGG.message;
    document.body.appendChild(el);

    const head = new THREE.Vector3(0, 1.3, 0); // capybara head, local space
    const deadline = performance.now() + EGG.popupMs;
    const remove = () => {
      el.remove();
      window.__eggBubble = null;
    };
    window.__eggBubble = { el, remove };

    function track() {
      if (performance.now() > deadline) {
        el.classList.add('fade');
        setTimeout(remove, 400);
        return;
      }
      _bubblePos.copy(head).applyMatrix4(pivot.matrixWorld).project(camera);
      // Behind the camera or off-screen: hide instead of mirroring.
      if (_bubblePos.z > 1) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = 'visible';
      const x = (_bubblePos.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-_bubblePos.y * 0.5 + 0.5) * window.innerHeight;
      el.style.left = x + 'px';
      el.style.top = y + 'px';
    }
    track();
    onRender(track);
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); dropBall(); }
  });

  // Debug hook for headless verification; harmless in production.
  window.__physicsDebug = { balls, world, capyBody, throwBall, get throws() { return throwCount; } };

  const system = function physicsSystem(simDt) {
    const frozen = reducedMotion.matches;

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

  // The throw system consumes this via physics.throwBall.
  system.throwBall = throwBall;
  return system;
}