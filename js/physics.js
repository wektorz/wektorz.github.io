import * as THREE from 'three';
import * as RAPIER from 'rapier';
import { P } from './params.js';

// Rapier physics: fixed ground, a kinematic capsule around the capybara,
// and dynamic balls dropped with Space that bounce and roll.
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _base = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

const BALL_RADIUS = 0.25;
const BALL_LIFETIME = 12; // seconds before a ball is recycled
const MAX_BALLS = 12;
const DROP_HEIGHT = 4;

export async function createPhysicsSystem(scene, pivot, reducedMotion, injectedWorld = null) {
  if (!injectedWorld) {
    await RAPIER.init();
  }
  const world = injectedWorld ?? new RAPIER.World({ x: 0, y: -9.81, z: 0 });

  // Fixed ground plane collider (matches the visual ground disc).
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(P.ground.radius, 0.5, P.ground.radius)
      .setTranslation(0, -0.5, 0)
      .setFriction(0.8)
      .setRestitution(0.2)
  );

  // Kinematic capsule approximating the capybara so balls bounce off it.
  // The capsule follows the spin pivot each step. Capsule axis is Y by
  // default; rotate it horizontal (along X) to match the body.
  const capyBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.5, 0)
  );
  world.createCollider(RAPIER.ColliderDesc.capsule(0.35, 0.55), capyBody);
  capyBody.setRotation({ x: 0, y: 0, z: 0.7071, w: 0.7071 }, true);

  // Ball pool: mesh + rigid body pairs.
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 20, 14);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xc96f3a, roughness: 0.55 });
  const balls = [];
  for (let i = 0; i < MAX_BALLS; i++) {
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);
    balls.push({ mesh, body: null, age: 0, active: false });
  }

  function dropBall() {
    const ball = balls.find((b) => !b.active);
    if (!ball) return;
    if (ball.body) { world.removeRigidBody(ball.body); ball.body = null; }
    // Drop from above the capybara with a little random offset.
    const x = (Math.random() - 0.5) * 1.2;
    const z = (Math.random() - 0.5) * 1.2;
    ball.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, DROP_HEIGHT, z)
        .setLinvel((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5)
        .setCcdEnabled(true)
    );
    world.createCollider(
      RAPIER.ColliderDesc.ball(BALL_RADIUS).setRestitution(0.65).setFriction(0.6),
      ball.body
    );
    ball.mesh.visible = true;
    ball.age = 0;
    ball.active = true;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); dropBall(); }
  });

  // Debug hook for headless verification; harmless in production.
  window.__physicsDebug = { balls, world, capyBody };

  return function physicsSystem(simDt) {
    if (reducedMotion.matches) return;

    // Keep the capybara capsule synced with the spinning pivot: the
    // pivot's Y spin composed with the horizontal-capsule base rotation.
    capyBody.setNextKinematicTranslation({ x: pivot.position.x, y: 0.5, z: pivot.position.z });
    _q.setFromAxisAngle(UP, pivot.rotation.y).multiply(_base);
    capyBody.setNextKinematicRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w });

    world.step();

    for (const ball of balls) {
      if (!ball.active) continue;
      ball.age += simDt;
      if (ball.age > BALL_LIFETIME || ball.body.translation().y < -5) {
        ball.active = false;
        ball.mesh.visible = false;
        world.removeRigidBody(ball.body);
        ball.body = null;
        continue;
      }
      const t = ball.body.translation();
      const r = ball.body.rotation();
      ball.mesh.position.set(t.x, t.y, t.z);
      ball.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  };
}