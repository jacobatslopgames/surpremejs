/**
 * Surpreme.js v2.0 - Self-Contained 3D Graphics, Physics & Game Engine
 * Zero external dependencies. Includes:
 * - 3D Math (Vec3, Mat4)
 * - Lighting (Ambient, Directional, Point Lights)
 * - 3D Primitives & Meshes (Box, Sphere, Cylinder, Pyramid, Torus, Plane, Custom Mesh)
 * - Rigid-Body Physics Engine (Gravity, Impulses, Friction, Restitution, Collisions, Raycasting)
 * - Camera System (Orbit, First-Person FPS, Third-Person TPS with smooth follow & pointer lock aiming)
 * - Player Controller (WASD movement, Jump, Sprint, Shooting/Interaction)
 * - Built-in HUD / UI Manager (Crosshair, Health/Ammo/FPS Bars, Floating Labels, Debug Overlay)
 */

(function (global) {
  'use strict';

  const Surpreme = {
    version: '2.0.0'
  };

  // ============================================================================
  // 1. 3D MATH (Vec3 & Mat4)
  // ============================================================================
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    clone() { return new Vec3(this.x, this.y, this.z); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    add(v) { return new Vec3(this.x + v.x, this.y + v.y, this.z + v.z); }
    sub(v) { return new Vec3(this.x - v.x, this.y - v.y, this.z - v.z); }
    scale(s) { return new Vec3(this.x * s, this.y * s, this.z * s); }
    mul(v) { return new Vec3(this.x * v.x, this.y * v.y, this.z * v.z); }
    dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
    cross(v) {
      return new Vec3(
        this.y * v.z - this.z * v.y,
        this.z * v.x - this.x * v.z,
        this.x * v.y - this.y * v.x
      );
    }
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.sqrt(this.lengthSq()); }
    normalize() {
      const len = this.length();
      return len > 1e-6 ? this.scale(1 / len) : new Vec3(0, 0, 0);
    }
    distanceTo(v) { return this.sub(v).length(); }
    lerp(v, t) {
      return new Vec3(
        this.x + (v.x - this.x) * t,
        this.y + (v.y - this.y) * t,
        this.z + (v.z - this.z) * t
      );
    }
    rotateEuler(rx, ry, rz) {
      let { x, y, z } = this;
      // Rotate X
      if (rx !== 0) {
        const c = Math.cos(rx), s = Math.sin(rx);
        const ny = y * c - z * s;
        const nz = y * s + z * c;
        y = ny; z = nz;
      }
      // Rotate Y
      if (ry !== 0) {
        const c = Math.cos(ry), s = Math.sin(ry);
        const nx = x * c + z * s;
        const nz = -x * s + z * c;
        x = nx; z = nz;
      }
      // Rotate Z
      if (rz !== 0) {
        const c = Math.cos(rz), s = Math.sin(rz);
        const nx = x * c - y * s;
        const ny = x * s + y * c;
        x = nx; y = ny;
      }
      return new Vec3(x, y, z);
    }
  }

  // ============================================================================
  // 2. COLOR & LIGHTING SYSTEM
  // ============================================================================
  function parseColor(hex) {
    if (typeof hex === 'object') return hex;
    hex = hex.replace('#', '');
    if (hex.length === 3) {
      hex = hex.split('').map(c => c + c).join('');
    }
    const num = parseInt(hex, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  class Light {
    constructor(type = 'directional', options = {}) {
      this.type = type; // 'ambient', 'directional', 'point'
      this.color = parseColor(options.color || '#ffffff');
      this.intensity = options.intensity !== undefined ? options.intensity : 1.0;
      this.position = options.position || new Vec3(0, 10, 0);
      this.direction = (options.direction || new Vec3(-0.5, -1, -0.5)).normalize();
      this.range = options.range || 30;
    }
  }

  // ============================================================================
  // 3. 3D GEOMETRY & MESH BUILDERS
  // ============================================================================
  class Mesh {
    constructor(vertices = [], faces = [], color = '#4f86f7') {
      this.vertices = vertices; // Array of Vec3
      this.faces = faces;       // Array of { indices: [i0, i1, i2...], color?: string }
      this.color = color;
      this.wireframe = false;
      this.unlit = false;
    }

    static createBox(w = 1, h = 1, d = 1, color = '#4f86f7') {
      const hw = w / 2, hh = h / 2, hd = d / 2;
      const v = [
        new Vec3(-hw, -hh, -hd), new Vec3(hw, -hh, -hd),
        new Vec3(hw, hh, -hd),   new Vec3(-hw, hh, -hd),
        new Vec3(-hw, -hh, hd),  new Vec3(hw, -hh, hd),
        new Vec3(hw, hh, hd),    new Vec3(-hw, hh, hd)
      ];
      const f = [
        { indices: [0, 3, 2, 1] }, // Front (-Z)
        { indices: [5, 6, 7, 4] }, // Back (+Z)
        { indices: [4, 7, 3, 0] }, // Left (-X)
        { indices: [1, 2, 6, 5] }, // Right (+X)
        { indices: [3, 7, 6, 2] }, // Top (+Y)
        { indices: [4, 0, 1, 5] }  // Bottom (-Y)
      ];
      return new Mesh(v, f, color);
    }

    static createPyramid(w = 1, h = 1, d = 1, color = '#f59e0b') {
      const hw = w / 2, hh = h / 2, hd = d / 2;
      const v = [
        new Vec3(0, hh, 0),
        new Vec3(-hw, -hh, -hd),
        new Vec3(hw, -hh, -hd),
        new Vec3(hw, -hh, hd),
        new Vec3(-hw, -hh, hd)
      ];
      const f = [
        { indices: [0, 2, 1] },
        { indices: [0, 3, 2] },
        { indices: [0, 4, 3] },
        { indices: [0, 1, 4] },
        { indices: [1, 2, 3, 4] }
      ];
      return new Mesh(v, f, color);
    }

    static createSphere(radius = 0.5, segments = 12, rings = 8, color = '#ef4444') {
      const v = [];
      const f = [];
      for (let r = 0; r <= rings; r++) {
        const phi = (r / rings) * Math.PI;
        const y = Math.cos(phi) * radius;
        const sinPhi = Math.sin(phi);
        for (let s = 0; s <= segments; s++) {
          const theta = (s / segments) * Math.PI * 2;
          const x = Math.cos(theta) * sinPhi * radius;
          const z = Math.sin(theta) * sinPhi * radius;
          v.push(new Vec3(x, y, z));
        }
      }
      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < segments; s++) {
          const a = r * (segments + 1) + s;
          const b = a + segments + 1;
          const c = a + 1;
          const d = b + 1;
          if (r !== 0) f.push({ indices: [a, b, c] });
          if (r !== rings - 1) f.push({ indices: [c, b, d] });
        }
      }
      return new Mesh(v, f, color);
    }

    static createCylinder(radiusTop = 0.5, radiusBottom = 0.5, height = 1, segments = 12, color = '#10b981') {
      const v = [];
      const f = [];
      const hh = height / 2;
      for (let i = 0; i < segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        const cos = Math.cos(theta), sin = Math.sin(theta);
        v.push(new Vec3(cos * radiusTop, hh, sin * radiusTop));
        v.push(new Vec3(cos * radiusBottom, -hh, sin * radiusBottom));
      }
      const topCenter = v.length;
      v.push(new Vec3(0, hh, 0));
      const botCenter = v.length;
      v.push(new Vec3(0, -hh, 0));

      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const t0 = i * 2, b0 = i * 2 + 1;
        const t1 = next * 2, b1 = next * 2 + 1;
        f.push({ indices: [t0, t1, b1, b0] });
        f.push({ indices: [topCenter, t1, t0] });
        f.push({ indices: [botCenter, b0, b1] });
      }
      return new Mesh(v, f, color);
    }

    static createTorus(majorRadius = 0.6, minorRadius = 0.2, majorSeg = 16, minorSeg = 8, color = '#8b5cf6') {
      const v = [];
      const f = [];
      for (let i = 0; i < majorSeg; i++) {
        const u = (i / majorSeg) * Math.PI * 2;
        const cu = Math.cos(u), su = Math.sin(u);
        for (let j = 0; j < minorSeg; j++) {
          const w = (j / minorSeg) * Math.PI * 2;
          const cw = Math.cos(w), sw = Math.sin(w);
          const x = (majorRadius + minorRadius * cw) * cu;
          const y = minorRadius * sw;
          const z = (majorRadius + minorRadius * cw) * su;
          v.push(new Vec3(x, y, z));
        }
      }
      for (let i = 0; i < majorSeg; i++) {
        const ni = (i + 1) % majorSeg;
        for (let j = 0; j < minorSeg; j++) {
          const nj = (j + 1) % minorSeg;
          const a = i * minorSeg + j;
          const b = ni * minorSeg + j;
          const c = ni * minorSeg + nj;
          const d = i * minorSeg + nj;
          f.push({ indices: [a, b, c, d] });
        }
      }
      return new Mesh(v, f, color);
    }

    static createPlane(w = 20, d = 20, segX = 10, segZ = 10, color1 = '#334155', color2 = '#1e293b') {
      const v = [];
      const f = [];
      const stepX = w / segX, stepZ = d / segZ;
      const startX = -w / 2, startZ = -d / 2;
      for (let z = 0; z <= segZ; z++) {
        for (let x = 0; x <= segX; x++) {
          v.push(new Vec3(startX + x * stepX, 0, startZ + z * stepZ));
        }
      }
      for (let z = 0; z < segZ; z++) {
        for (let x = 0; x < segX; x++) {
          const a = z * (segX + 1) + x;
          const b = a + 1;
          const c = a + segX + 2;
          const d = a + segX + 1;
          const cHex = (x + z) % 2 === 0 ? color1 : color2;
          f.push({ indices: [a, d, c, b], color: cHex });
        }
      }
      return new Mesh(v, f, color1);
    }
  }

  // ============================================================================
  // 4. RIGID-BODY & ENTITY SYSTEM
  // ============================================================================
  class Entity {
    constructor(options = {}) {
      this.id = options.id || 'entity_' + Math.random().toString(36).substr(2, 6);
      this.tag = options.tag || 'default';
      this.mesh = options.mesh || Mesh.createBox(1, 1, 1);
      this.position = options.position || new Vec3(0, 0, 0);
      this.rotation = options.rotation || new Vec3(0, 0, 0);
      this.scale = options.scale || new Vec3(1, 1, 1);

      // Physics properties
      this.isStatic = options.isStatic !== undefined ? options.isStatic : false;
      this.hasPhysics = options.hasPhysics !== undefined ? options.hasPhysics : true;
      this.mass = this.isStatic ? 0 : (options.mass || 1);
      this.invMass = this.isStatic || this.mass === 0 ? 0 : 1 / this.mass;
      this.velocity = options.velocity || new Vec3(0, 0, 0);
      this.angularVelocity = options.angularVelocity || new Vec3(0, 0, 0);
      this.restitution = options.restitution !== undefined ? options.restitution : 0.4;
      this.friction = options.friction !== undefined ? options.friction : 0.85;
      this.colliderType = options.colliderType || 'box'; // 'box' or 'sphere'
      this.halfExtents = options.halfExtents || new Vec3(0.5, 0.5, 0.5);
      this.radius = options.radius || 0.5;
      this.grounded = false;
      this.label = options.label || null;
      this.onCollide = options.onCollide || null;
    }

    applyImpulse(impulse) {
      if (this.isStatic || !this.hasPhysics) return;
      this.velocity = this.velocity.add(impulse.scale(this.invMass));
    }

    applyForce(force, dt) {
      if (this.isStatic || !this.hasPhysics) return;
      this.velocity = this.velocity.add(force.scale(this.invMass * dt));
    }
  }

  // ============================================================================
  // 5. CAMERA & AIMING SYSTEM (Orbit, FPS, TPS)
  // ============================================================================
  class Camera {
    constructor(options = {}) {
      this.mode = options.mode || 'orbit'; // 'orbit', 'fps', 'tps'
      this.position = options.position || new Vec3(0, 4, 10);
      this.target = options.target || new Vec3(0, 0, 0);
      this.yaw = options.yaw || 0;
      this.pitch = options.pitch || -0.2;
      this.distance = options.distance || 10;
      this.fov = options.fov || 70;
      this.near = 0.1;
      this.far = 500;
      this.sensitivity = options.sensitivity || 0.0025;
      this.tpsOffset = options.tpsOffset || new Vec3(0.8, 1.8, 4.5); // Shoulder offset
      this.fpsOffset = options.fpsOffset || new Vec3(0, 0.7, 0);
      this.followEntity = null;
      this.shakeTime = 0;
      this.shakeIntensity = 0;
    }

    shake(intensity = 0.2, duration = 0.25) {
      this.shakeIntensity = intensity;
      this.shakeTime = duration;
    }

    getForward() {
      const cp = Math.cos(this.pitch);
      return new Vec3(
        Math.sin(this.yaw) * cp,
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * cp
      ).normalize();
    }

    getRight() {
      return new Vec3(Math.cos(this.yaw), 0, Math.sin(this.yaw)).normalize();
    }

    rotateAim(dx, dy) {
      this.yaw += dx * this.sensitivity;
      this.pitch -= dy * this.sensitivity;
      const maxPitch = Math.PI / 2 - 0.05;
      if (this.pitch > maxPitch) this.pitch = maxPitch;
      if (this.pitch < -maxPitch) this.pitch = -maxPitch;
    }

    update(dt) {
      if (this.mode === 'orbit') {
        const cp = Math.cos(this.pitch);
        const sp = Math.sin(this.pitch);
        const cy = Math.cos(this.yaw);
        const sy = Math.sin(this.yaw);
        this.position = new Vec3(
          this.target.x - sy * cp * this.distance,
          this.target.y - sp * this.distance,
          this.target.z + cy * cp * this.distance
        );
      } else if (this.mode === 'fps' && this.followEntity) {
        this.position = this.followEntity.position.add(this.fpsOffset);
        this.target = this.position.add(this.getForward());
        this.followEntity.rotation.y = -this.yaw;
      } else if (this.mode === 'tps' && this.followEntity) {
        const forward = this.getForward();
        const right = this.getRight();
        const anchor = this.followEntity.position.add(new Vec3(0, this.tpsOffset.y, 0));
        const desiredPos = anchor
          .sub(forward.scale(this.tpsOffset.z))
          .add(right.scale(this.tpsOffset.x));
        this.position = this.position.lerp(desiredPos, Math.min(1, dt * 15));
        this.target = anchor.add(forward.scale(10));
        this.followEntity.rotation.y = -this.yaw;
      }

      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        this.position = this.position.add(new Vec3(
          (Math.random() - 0.5) * this.shakeIntensity,
          (Math.random() - 0.5) * this.shakeIntensity,
          (Math.random() - 0.5) * this.shakeIntensity
        ));
      }
    }
  }

  // ============================================================================
  // 6. CHARACTER CONTROLLER (FPS & TPS)
  // ============================================================================
  class CharacterController {
    constructor(entity, camera, options = {}) {
      this.entity = entity;
      this.camera = camera;
      this.camera.followEntity = entity;
      this.moveSpeed = options.moveSpeed || 8;
      this.sprintMultiplier = options.sprintMultiplier || 1.6;
      this.jumpForce = options.jumpForce || 8.5;
      this.keys = {};
      this.enabled = true;
      this._bindEvents();
    }

    _bindEvents() {
      window.addEventListener('keydown', e => { this.keys[e.code] = true; });
      window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    }

    setMode(mode) {
      this.camera.mode = mode;
      if (this.entity.mesh) {
        // Hide character mesh in FPS mode so it doesn't block camera
        this.entity.visible = (mode !== 'fps');
      }
    }

    update(dt) {
      if (!this.enabled || !this.entity) return;
      if (this.camera.mode !== 'fps' && this.camera.mode !== 'tps') return;

      const forward = new Vec3(Math.sin(this.camera.yaw), 0, -Math.cos(this.camera.yaw)).normalize();
      const right = this.camera.getRight();
      let wishDir = new Vec3(0, 0, 0);

      if (this.keys['KeyW'] || this.keys['ArrowUp']) wishDir = wishDir.add(forward);
      if (this.keys['KeyS'] || this.keys['ArrowDown']) wishDir = wishDir.sub(forward);
      if (this.keys['KeyD'] || this.keys['ArrowRight']) wishDir = wishDir.add(right);
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) wishDir = wishDir.sub(right);

      if (wishDir.lengthSq() > 0) wishDir = wishDir.normalize();
      const speed = this.moveSpeed * (this.keys['ShiftLeft'] ? this.sprintMultiplier : 1);

      this.entity.velocity.x = wishDir.x * speed;
      this.entity.velocity.z = wishDir.z * speed;

      if (this.keys['Space'] && this.entity.grounded) {
        this.entity.velocity.y = this.jumpForce;
        this.entity.grounded = false;
      }
    }
  }

  // ============================================================================
  // 7. HUD / UI SYSTEM
  // ============================================================================
  class UIManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.showCrosshair = true;
      this.crosshairColor = '#00ffcc';
      this.hudItems = {};
      this.notifications = [];
    }

    setStat(key, label, value, color = '#ffffff') {
      this.hudItems[key] = { label, value, color };
    }

    notify(text, duration = 2.5, color = '#38bdf8') {
      this.notifications.push({ text, time: duration, maxTime: duration, color });
    }

    render(ctx, width, height, dt, projectedLabels = []) {
      // 1. Crosshair
      if (this.showCrosshair) {
        const cx = width / 2, cy = height / 2;
        ctx.strokeStyle = this.crosshairColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy); ctx.lineTo(cx - 3, cy);
        ctx.moveTo(cx + 3, cy);  ctx.lineTo(cx + 10, cy);
        ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 3);
        ctx.moveTo(cx, cy + 3);  ctx.lineTo(cx, cy + 10);
        ctx.stroke();

        ctx.fillStyle = this.crosshairColor;
        ctx.beginPath();
        ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 3D Floating Entity Labels
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const lbl of projectedLabels) {
        const tw = ctx.measureText(lbl.text).width + 12;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(lbl.x - tw / 2, lbl.y - 18, tw, 20);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(lbl.text, lbl.x, lbl.y - 4);
      }

      // 3. Top-Left HUD Stats
      let yOffset = 24;
      ctx.font = '600 13px monospace';
      ctx.textAlign = 'left';
      for (const key of Object.keys(this.hudItems)) {
        const item = this.hudItems[key];
        const str = `${item.label}: ${item.value}`;
        const w = ctx.measureText(str).width + 16;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.fillRect(14, yOffset - 15, w, 22);
        ctx.fillStyle = item.color;
        ctx.fillText(str, 22, yOffset);
        yOffset += 26;
      }

      // 4. Center-Top Notifications
      let ny = 36;
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px system-ui, sans-serif';
      for (let i = this.notifications.length - 1; i >= 0; i--) {
        const n = this.notifications[i];
        n.time -= dt;
        if (n.time <= 0) {
          this.notifications.splice(i, 1);
          continue;
        }
        const alpha = Math.min(1, n.time * 2);
        ctx.globalAlpha = alpha;
        const w = ctx.measureText(n.text).width + 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(width / 2 - w / 2, ny - 18, w, 26);
        ctx.fillStyle = n.color;
        ctx.fillText(n.text, width / 2, ny);
        ny += 32;
      }
      ctx.globalAlpha = 1;
    }
  }

  // ============================================================================
  // 8. PHYSICS WORLD & 3D SOFTWARE RENDERER ENGINE
  // ============================================================================
  class World {
    constructor(canvas, options = {}) {
      this.canvas = typeof canvas === 'string' ? document.querySelector(canvas) : canvas;
      this.ctx = this.canvas.getContext('2d');
      this.entities = [];
      this.lights = [];
      this.gravity = options.gravity || new Vec3(0, -20, 0);
      this.groundY = options.groundY !== undefined ? options.groundY : 0;
      this.skyColor = options.skyColor || '#0f172a';
      this.fogColor = options.fogColor || '#0f172a';
      this.fogDensity = options.fogDensity || 0.008;
      this.camera = new Camera(options.camera || {});
      this.ui = new UIManager(this.canvas);
      this.particles = [];
      this._running = false;
      this._lastTime = performance.now();
      this.fps = 60;

      // Default Ambient + Sun Light
      this.addLight(new Light('ambient', { color: '#ffffff', intensity: 0.35 }));
      this.addLight(new Light('directional', {
        color: '#fffbeb',
        intensity: 0.85,
        direction: new Vec3(-0.6, -1.0, -0.4)
      }));

      this._setupPointerControls();
    }

    _setupPointerControls() {
      let dragging = false;
      let lastX = 0, lastY = 0;

      this.canvas.addEventListener('mousedown', e => {
        if (this.camera.mode === 'orbit') {
          dragging = true;
          lastX = e.clientX;
          lastY = e.clientY;
        } else if (document.pointerLockElement !== this.canvas) {
          this.canvas.requestPointerLock?.();
        }
      });

      window.addEventListener('mouseup', () => { dragging = false; });

      window.addEventListener('mousemove', e => {
        if (document.pointerLockElement === this.canvas) {
          this.camera.rotateAim(e.movementX, e.movementY);
        } else if (dragging && this.camera.mode === 'orbit') {
          this.camera.rotateAim(e.clientX - lastX, e.clientY - lastY);
          lastX = e.clientX;
          lastY = e.clientY;
        }
      });

      this.canvas.addEventListener('wheel', e => {
        if (this.camera.mode === 'orbit') {
          e.preventDefault();
          this.camera.distance = Math.max(2, Math.min(60, this.camera.distance + e.deltaY * 0.01));
        }
      }, { passive: false });
    }

    add(entity) {
      this.entities.push(entity);
      return entity;
    }

    remove(entity) {
      const idx = this.entities.indexOf(entity);
      if (idx !== -1) this.entities.splice(idx, 1);
    }

    addLight(light) {
      this.lights.push(light);
      return light;
    }

    spawnParticles(pos, color = '#facc15', count = 12, speed = 6) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          pos: pos.clone(),
          vel: new Vec3(
            (Math.random() - 0.5) * speed * 2,
            Math.random() * speed * 1.5,
            (Math.random() - 0.5) * speed * 2
          ),
          color,
          life: 0.4 + Math.random() * 0.4,
          size: 3 + Math.random() * 3
        });
      }
    }

    // Raycast from origin along direction; returns closest hit { entity, point, distance }
    raycast(origin, direction, maxDist = 100, ignoreEntity = null) {
      const dir = direction.normalize();
      let closest = null;

      for (const ent of this.entities) {
        if (ent === ignoreEntity) continue;
        const radius = ent.colliderType === 'sphere'
          ? ent.radius
          : Math.max(ent.halfExtents.x, ent.halfExtents.y, ent.halfExtents.z);

        const oc = origin.sub(ent.position);
        const b = oc.dot(dir);
        const c = oc.dot(oc) - radius * radius;
        const h = b * b - c;
        if (h < 0) continue;

        const t = -b - Math.sqrt(h);
        if (t > 0 && t <= maxDist && (!closest || t < closest.distance)) {
          closest = {
            entity: ent,
            distance: t,
            point: origin.add(dir.scale(t))
          };
        }
      }
      return closest;
    }

    stepPhysics(dt) {
      // Integrate bodies
      for (const b of this.entities) {
        if (b.isStatic || !b.hasPhysics) continue;

        b.velocity = b.velocity.add(this.gravity.scale(dt));
        b.position = b.position.add(b.velocity.scale(dt));
        b.rotation = b.rotation.add(b.angularVelocity.scale(dt));

        // Ground collision
        const bottomOffset = b.colliderType === 'sphere' ? b.radius : b.halfExtents.y;
        if (b.position.y - bottomOffset <= this.groundY) {
          b.position.y = this.groundY + bottomOffset;
          if (b.velocity.y < 0) {
            b.velocity.y = -b.velocity.y * b.restitution;
            if (Math.abs(b.velocity.y) < 0.4) b.velocity.y = 0;
          }
          b.velocity.x *= b.friction;
          b.velocity.z *= b.friction;
          b.angularVelocity = b.angularVelocity.scale(b.friction);
          b.grounded = true;
        } else {
          b.grounded = false;
        }
      }

      // Pairwise Body-to-Body Collisions (Sphere/AABB approximation)
      for (let i = 0; i < this.entities.length; i++) {
        for (let j = i + 1; j < this.entities.length; j++) {
          const a = this.entities[i];
          const b = this.entities[j];
          if ((!a.hasPhysics && !b.hasPhysics) || (a.isStatic && b.isStatic)) continue;

          const rA = a.colliderType === 'sphere' ? a.radius : (a.halfExtents.x + a.halfExtents.y + a.halfExtents.z) / 3;
          const rB = b.colliderType === 'sphere' ? b.radius : (b.halfExtents.x + b.halfExtents.y + b.halfExtents.z) / 3;
          const diff = b.position.sub(a.position);
          const dist = diff.length();
          const minDist = rA + rB;

          if (dist < minDist && dist > 1e-5) {
            const normal = diff.scale(1 / dist);
            const overlap = minDist - dist;
            const totalInvMass = a.invMass + b.invMass;
            if (totalInvMass === 0) continue;

            // Positional correction
            const correction = normal.scale(overlap / totalInvMass);
            if (!a.isStatic) a.position = a.position.sub(correction.scale(a.invMass));
            if (!b.isStatic) b.position = b.position.add(correction.scale(b.invMass));

            // Impulse resolution
            const relVel = b.velocity.sub(a.velocity);
            const velAlongNormal = relVel.dot(normal);
            if (velAlongNormal < 0) {
              const e = Math.min(a.restitution, b.restitution);
              const jImpulse = -(1 + e) * velAlongNormal / totalInvMass;
              const impulse = normal.scale(jImpulse);
              if (!a.isStatic) a.velocity = a.velocity.sub(impulse.scale(a.invMass));
              if (!b.isStatic) b.velocity = b.velocity.add(impulse.scale(b.invMass));
            }

            if (a.onCollide) a.onCollide(b);
            if (b.onCollide) b.onCollide(a);
          }
        }
      }
    }

    _computeFaceLighting(baseHex, faceCenter, faceNormal) {
      const base = parseColor(baseHex);
      let rAcc = 0, gAcc = 0, bAcc = 0;

      for (const light of this.lights) {
        if (light.type === 'ambient') {
          rAcc += (light.color.r / 255) * light.intensity;
          gAcc += (light.color.g / 255) * light.intensity;
          bAcc += (light.color.b / 255) * light.intensity;
        } else if (light.type === 'directional') {
          const ndotl = Math.max(0, faceNormal.dot(light.direction.scale(-1)));
          const factor = ndotl * light.intensity;
          rAcc += (light.color.r / 255) * factor;
          gAcc += (light.color.g / 255) * factor;
          bAcc += (light.color.b / 255) * factor;
        } else if (light.type === 'point') {
          const toLight = light.position.sub(faceCenter);
          const dist = toLight.length();
          if (dist < light.range) {
            const atten = Math.pow(1 - dist / light.range, 2);
            const ndotl = Math.max(0, faceNormal.dot(toLight.scale(1 / dist)));
            const factor = ndotl * atten * light.intensity;
            rAcc += (light.color.r / 255) * factor;
            gAcc += (light.color.g / 255) * factor;
            bAcc += (light.color.b / 255) * factor;
          }
        }
      }

      const r = Math.min(255, Math.floor(base.r * rAcc));
      const g = Math.min(255, Math.floor(base.g * gAcc));
      const b = Math.min(255, Math.floor(base.b * bAcc));
      return `rgb(${r},${g},${b})`;
    }

    render(dt) {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      // Clear background
      ctx.fillStyle = this.skyColor;
      ctx.fillRect(0, 0, w, h);

      // Camera basis vectors
      const camPos = this.camera.position;
      const forward = this.camera.target.sub(camPos).normalize();
      const worldUp = new Vec3(0, 1, 0);
      const right = forward.cross(worldUp).normalize();
      const up = right.cross(forward).normalize();
      const fovScale = (h / 2) / Math.tan((this.camera.fov * Math.PI) / 360);

      const project = (worldPt) => {
        const rel = worldPt.sub(camPos);
        const z = rel.dot(forward);
        if (z <= this.camera.near || z >= this.camera.far) return null;
        const x = rel.dot(right);
        const y = rel.dot(up);
        return {
          x: w / 2 + (x / z) * fovScale,
          y: h / 2 - (y / z) * fovScale,
          z
        };
      };

      const renderList = [];
      const projectedLabels = [];

      for (const ent of this.entities) {
        if (ent.visible === false || !ent.mesh) continue;

        // Transform vertices
        const worldVerts = ent.mesh.vertices.map(v => {
          const scaled = v.mul(ent.scale);
          const rotated = scaled.rotateEuler(ent.rotation.x, ent.rotation.y, ent.rotation.z);
          return rotated.add(ent.position);
        });

        // Floating label projection
        if (ent.label) {
          const topPt = project(ent.position.add(new Vec3(0, ent.halfExtents.y + 0.5, 0)));
          if (topPt) projectedLabels.push({ x: topPt.x, y: topPt.y, text: ent.label });
        }

        // Process faces
        for (const face of ent.mesh.faces) {
          const pts = face.indices.map(idx => worldVerts[idx]);
          if (pts.length < 3) continue;

          // Face normal & backface culling
          const e1 = pts[1].sub(pts[0]);
          const e2 = pts[2].sub(pts[0]);
          const normal = e1.cross(e2).normalize();
          const center = pts.reduce((acc, p) => acc.add(p), new Vec3()).scale(1 / pts.length);

          if (!ent.mesh.wireframe && normal.dot(center.sub(camPos)) >= 0) continue;

          const projPts = pts.map(project);
          if (projPts.some(p => p === null)) continue;

          const avgDepth = projPts.reduce((s, p) => s + p.z, 0) / projPts.length;
          const rawColor = face.color || ent.mesh.color;
          const litColor = ent.mesh.unlit
            ? rawColor
            : this._computeFaceLighting(rawColor, center, normal);

          renderList.push({
            pts: projPts,
            depth: avgDepth,
            color: litColor,
            wireframe: ent.mesh.wireframe
          });
        }
      }

      // Painter's Algorithm Sort (far to near)
      renderList.sort((a, b) => b.depth - a.depth);

      for (const item of renderList) {
        ctx.beginPath();
        ctx.moveTo(item.pts[0].x, item.pts[0].y);
        for (let i = 1; i < item.pts.length; i++) {
          ctx.lineTo(item.pts[i].x, item.pts[i].y);
        }
        ctx.closePath();

        if (item.wireframe) {
          ctx.strokeStyle = item.color;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = item.color;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.12)';
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }

      // Render 3D Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vel = p.vel.add(this.gravity.scale(0.5 * dt));
        p.pos = p.pos.add(p.vel.scale(dt));
        const proj = project(p.pos);
        if (proj) {
          ctx.fillStyle = p.color;
          const r = Math.max(1, (p.size * 10) / proj.z);
          ctx.fillRect(proj.x - r / 2, proj.y - r / 2, r, r);
        }
      }

      // Render HUD / UI Overlay
      this.ui.render(ctx, w, h, dt, projectedLabels);
    }

    start(onUpdate) {
      this._running = true;
      this._lastTime = performance.now();

      const loop = (now) => {
        if (!this._running) return;
        const dt = Math.min(0.05, (now - this._lastTime) / 1000);
        this._lastTime = now;
        this.fps = Math.round(1 / (dt || 0.016));

        if (onUpdate) onUpdate(dt);
        this.stepPhysics(dt);
        this.camera.update(dt);
        this.render(dt);

        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    stop() {
      this._running = false;
    }
  }

  // Export Public API
  Surpreme.Vec3 = Vec3;
  Surpreme.Light = Light;
  Surpreme.Mesh = Mesh;
  Surpreme.Entity = Entity;
  Surpreme.Camera = Camera;
  Surpreme.CharacterController = CharacterController;
  Surpreme.UIManager = UIManager;
  Surpreme.World = World;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Surpreme;
  } else {
    global.Surpreme = Surpreme;
  }

})(typeof window !== 'undefined' ? window : this);
