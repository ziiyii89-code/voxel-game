// Player physics: gravity, jumping, AABB collision against solid blocks, and a
// fly/noclip toggle. The player position is the centre of the feet; the AABB
// extends upward by PLAYER_HEIGHT.
import { isSolid, isIce, isClimbable, isWater, isLava } from './blocks.js';

export const PLAYER_HALF = 0.3;     // half width/depth
const PLAYER_HEIGHT = 1.8;   // total height
export const EYE_HEIGHT = 1.62;

// Physics constants (exported so the parkour course can compute a jump budget
// from the exact same numbers the player actually uses).
export const GRAVITY = 28;          // blocks / s^2
export const JUMP_SPEED = 9.2;      // blocks / s
export const WALK_SPEED = 5.0;      // blocks / s
export const SPRINT_MULT = 1.7;     // sprint speed multiplier
const FLY_SPEED = 11.0;      // blocks / s
const MAX_FALL = 60;

const ICE_ACCEL = 0.12;      // how fast velocity approaches wish speed on ice
const CLIMB_UP = 4.5;        // ladder climb-up speed
const CLIMB_DOWN = 3.0;      // ladder slide-down speed
const SWIM_UP = 5.2;         // swim-up speed while holding jump
const SWIM_DOWN = 3.2;
const SWIM_MAX_FALL = 2.4;   // sink speed cap in water
const SWIM_SPEED = 3.2;      // horizontal swim speed

export const HEALTH_MAX = 20;
export const HUNGER_MAX = 20;

const FALL_SAFE = 3.5;       // blocks of fall absorbed before damage
const HUNGER_DRAIN = 0.10;   // base hunger lost per second
const HUNGER_SPRINT = 0.30;  // extra per second while sprint-moving
const HUNGER_JUMP = 0.18;    // per jump
const REGEN_HUNGER_MIN = 17; // hunger required to regenerate health
const REGEN_RATE = 0.9;      // health/s while regenerating
const REGEN_COST = 0.12;     // extra hunger/s spent while regenerating
const STARVE_RATE = 0.7;     // health/s lost at zero hunger

export class Player {
  constructor(x, y, z) {
    this.position = { x, y, z };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = 0;     // radians, around Y
    this.pitch = 0;   // radians, look up/down
    this.onGround = false;
    this.flying = false;

    // Survival stats.
    this.health = HEALTH_MAX;
    this.hunger = HUNGER_MAX;

    // Fall-damage tracking.
    this._airborne = false;
    this._apexY = y;
    this.fallDamageEnabled = true; // disabled in the parkour course

    // Reported once per landing so callers (HUD) can react.
    this.lastFallDamage = 0;
    this.onLadder = false;
    this.inWater = false;
    this.inLava = false;
  }

  toggleFly() {
    this.flying = !this.flying;
    this.velocity.y = 0;
    return this.flying;
  }

  // input: { forward, back, left, right, jump, down, sprint }
  update(dt, world, input) {
    // Horizontal movement relative to yaw.
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);

    let mf = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    let ms = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const len = Math.hypot(mf, ms);
    if (len > 0) {
      mf /= len;
      ms /= len;
    }

    // Forward is -Z when yaw = 0 (Three.js convention).
    this.inWater = !this.flying && this._touchingWater(world);
    this.inLava = !this.flying && this._touchingLava(world);
    const inFluid = this.inWater || this.inLava;
    const speed = this.flying
      ? FLY_SPEED * (input.sprint ? SPRINT_MULT : 1)
      : inFluid
        ? SWIM_SPEED
        : WALK_SPEED * (input.sprint ? SPRINT_MULT : 1);
    const wishX = (mf * -sin + ms * cos) * speed;
    const wishZ = (mf * -cos - ms * sin) * speed;

    // Ice keeps momentum: velocity eases toward the wish velocity instead of
    // snapping to it (only meaningful while standing on ice).
    const onIce = !this.flying && this.onGround && this._standingOnIce(world);
    if (onIce) {
      this.velocity.x += (wishX - this.velocity.x) * ICE_ACCEL;
      this.velocity.z += (wishZ - this.velocity.z) * ICE_ACCEL;
    } else {
      this.velocity.x = wishX;
      this.velocity.z = wishZ;
    }

    // Ladder detection: the player overlaps a climbable block.
    this.onLadder = !this.flying && this._touchingLadder(world);
    const climbWall = this.onLadder ? this._climbWall(world) : null;
    if (climbWall) {
      if (climbWall.dx && this.velocity.x * climbWall.dx > 0) this.velocity.x = 0;
      if (climbWall.dz && this.velocity.z * climbWall.dz > 0) this.velocity.z = 0;
    }

    if (this.flying) {
      let vy = 0;
      if (input.jump) vy += 1;
      if (input.down) vy -= 1;
      this.velocity.y = vy * FLY_SPEED;
    } else if (this.onLadder) {
      // On a ladder: climb up while holding forward/jump, otherwise slide down.
      if (input.jump || input.forward) this.velocity.y = CLIMB_UP;
      else this.velocity.y = -CLIMB_DOWN;
    } else if (this.inWater || this.inLava) {
      // Swim: jump/forward rises, Shift sinks, otherwise drift slowly down.
      if (input.jump || input.forward) this.velocity.y = SWIM_UP;
      else if (input.down) this.velocity.y = -SWIM_DOWN;
      else {
        this.velocity.y -= GRAVITY * 0.12 * dt;
        if (this.velocity.y < -SWIM_MAX_FALL) this.velocity.y = -SWIM_MAX_FALL;
        if (this.velocity.y > SWIM_UP) this.velocity.y = SWIM_UP;
      }
    } else {
      this.velocity.y -= GRAVITY * dt;
      if (this.velocity.y < -MAX_FALL) this.velocity.y = -MAX_FALL;
      if (input.jump && this.onGround) {
        this.velocity.y = JUMP_SPEED;
        this.onGround = false;
        this.hunger = Math.max(0, this.hunger - HUNGER_JUMP);
      }
    }

    this.lastFallDamage = 0;

    if (this.flying) {
      // No collision in fly/noclip mode; reset fall tracking.
      this.position.x += this.velocity.x * dt;
      this.position.y += this.velocity.y * dt;
      this.position.z += this.velocity.z * dt;
      this.onGround = false;
      this._airborne = false;
      this._apexY = this.position.y;
      return;
    }

    this._moveAxis(world, 'x', this.velocity.x * dt);
    this._moveAxis(world, 'z', this.velocity.z * dt);
    this._moveAxis(world, 'y', this.velocity.y * dt);
    if (climbWall) this._holdOffWall(climbWall);

    // Fall-damage bookkeeping: track the highest point while airborne and
    // apply damage on landing if the drop exceeded the safe distance.
    if (!this.onGround) {
      if (!this._airborne) {
        this._airborne = true;
        this._apexY = this.position.y;
      } else if (this.position.y > this._apexY) {
        this._apexY = this.position.y;
      }
    } else if (this._airborne) {
      this._airborne = false;
      const fall = this._apexY - this.position.y;
      if (this.fallDamageEnabled && fall > FALL_SAFE) {
        const dmg = Math.floor(fall - FALL_SAFE);
        if (dmg > 0) {
          this.health = Math.max(0, this.health - dmg);
          this.lastFallDamage = dmg;
        }
      }
      this._apexY = this.position.y;
    }
  }

  // Is the block directly under the player's feet ice?
  _standingOnIce(world) {
    const p = this.position;
    const y = Math.floor(p.y - 0.05);
    return (
      isIce(world.getBlock(Math.floor(p.x - PLAYER_HALF), y, Math.floor(p.z - PLAYER_HALF))) ||
      isIce(world.getBlock(Math.floor(p.x + PLAYER_HALF), y, Math.floor(p.z - PLAYER_HALF))) ||
      isIce(world.getBlock(Math.floor(p.x - PLAYER_HALF), y, Math.floor(p.z + PLAYER_HALF))) ||
      isIce(world.getBlock(Math.floor(p.x + PLAYER_HALF), y, Math.floor(p.z + PLAYER_HALF)))
    );
  }

  _climbWall(world) {
    const x = Math.floor(this.position.x);
    const y = Math.floor(this.position.y + 0.9);
    const z = Math.floor(this.position.z);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dx, dz] of dirs) {
      if (isSolid(world.getBlock(x + dx, y, z + dz))) return { dx, dz, x: x + dx, z: z + dz };
    }
    return null;
  }

  // Keep the body in front of the wall the ladder/vine is attached to so the
  // camera never sits inside the wall or the climb plane.
  _holdOffWall(wall) {
    const gap = PLAYER_HALF + 0.14;
    if (wall.dx === -1) {
      const face = wall.x + 1;
      if (this.position.x < face + gap) this.position.x = face + gap;
    } else if (wall.dx === 1) {
      const face = wall.x;
      if (this.position.x > face - gap) this.position.x = face - gap;
    } else if (wall.dz === -1) {
      const face = wall.z + 1;
      if (this.position.z < face + gap) this.position.z = face + gap;
    } else if (wall.dz === 1) {
      const face = wall.z;
      if (this.position.z > face - gap) this.position.z = face - gap;
    }
  }

  _touchingLava(world) {
    const a = this.getAABB();
    for (let y = Math.floor(a.minY); y <= Math.floor(a.maxY); y++) {
      for (let z = Math.floor(a.minZ); z <= Math.floor(a.maxZ); z++) {
        for (let x = Math.floor(a.minX); x <= Math.floor(a.maxX); x++) {
          if (isLava(world.getBlock(x, y, z))) return true;
        }
      }
    }
    return false;
  }

  _touchingWater(world) {
    const a = this.getAABB();
    for (let y = Math.floor(a.minY); y <= Math.floor(a.maxY); y++) {
      for (let z = Math.floor(a.minZ); z <= Math.floor(a.maxZ); z++) {
        for (let x = Math.floor(a.minX); x <= Math.floor(a.maxX); x++) {
          if (isWater(world.getBlock(x, y, z))) return true;
        }
      }
    }
    return false;
  }

  // Does the player's body overlap a climbable (ladder) block?
  _touchingLadder(world) {
    const p = this.position;
    const minX = Math.floor(p.x - PLAYER_HALF);
    const maxX = Math.floor(p.x + PLAYER_HALF);
    const minZ = Math.floor(p.z - PLAYER_HALF);
    const maxZ = Math.floor(p.z + PLAYER_HALF);
    const minY = Math.floor(p.y);
    const maxY = Math.floor(p.y + PLAYER_HEIGHT - 0.1);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (isClimbable(world.getBlock(x, y, z))) return true;
        }
      }
    }
    return false;
  }

  // Advance hunger / health regeneration / starvation. Called only while the
  // player is actively playing (not in menus / not dead).
  survivalTick(dt, input) {
    if (this.flying) return; // creative-ish flight pauses survival drain

    const moving = input.forward || input.back || input.left || input.right;
    let drain = HUNGER_DRAIN;
    if (input.sprint && moving) drain += HUNGER_SPRINT;
    this.hunger = Math.max(0, this.hunger - drain * dt);

    if (this.hunger >= REGEN_HUNGER_MIN && this.health < HEALTH_MAX) {
      this.health = Math.min(HEALTH_MAX, this.health + REGEN_RATE * dt);
      this.hunger = Math.max(0, this.hunger - REGEN_COST * dt);
    } else if (this.hunger <= 0) {
      this.health = Math.max(0, this.health - STARVE_RATE * dt);
    }
  }

  // Spend hunger for an action (e.g. breaking a block).
  addExhaustion(amount) {
    this.hunger = Math.max(0, this.hunger - amount);
  }

  // Eat: restore hunger up to the max. Returns true if any was restored.
  eat(amount) {
    if (this.hunger >= HUNGER_MAX) return false;
    this.hunger = Math.min(HUNGER_MAX, this.hunger + amount);
    return true;
  }

  resetStats() {
    this.health = HEALTH_MAX;
    this.hunger = HUNGER_MAX;
    this._airborne = false;
    this._apexY = this.position.y;
    this.lastFallDamage = 0;
  }

  _moveAxis(world, axis, amount) {
    if (amount === 0) return;
    this.position[axis] += amount;

    if (this._collides(world)) {
      // Step back out of the collision and zero velocity on this axis.
      this.position[axis] -= amount;

      // Resolve to the contact surface for vertical moves so the player rests
      // exactly on the ground / under ceilings.
      if (axis === 'y') {
        if (amount < 0) this.onGround = true;
        this.velocity.y = 0;
      } else {
        this.velocity[axis] = 0;
      }
    } else if (axis === 'y') {
      if (amount < 0) this.onGround = false;
    }
  }

  _collides(world) {
    const p = this.position;
    const minX = Math.floor(p.x - PLAYER_HALF);
    const maxX = Math.floor(p.x + PLAYER_HALF);
    const minY = Math.floor(p.y);
    const maxY = Math.floor(p.y + PLAYER_HEIGHT);
    const minZ = Math.floor(p.z - PLAYER_HALF);
    const maxZ = Math.floor(p.z + PLAYER_HALF);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (isSolid(world.getBlock(x, y, z))) return true;
        }
      }
    }
    return false;
  }

  // AABB bounds for a candidate position (used to avoid placing inside player).
  getAABB() {
    const p = this.position;
    return {
      minX: p.x - PLAYER_HALF, maxX: p.x + PLAYER_HALF,
      minY: p.y, maxY: p.y + PLAYER_HEIGHT,
      minZ: p.z - PLAYER_HALF, maxZ: p.z + PLAYER_HALF,
    };
  }

  // True if the unit block at (bx,by,bz) overlaps the player's AABB.
  intersectsBlock(bx, by, bz) {
    const a = this.getAABB();
    return (
      a.minX < bx + 1 && a.maxX > bx &&
      a.minY < by + 1 && a.maxY > by &&
      a.minZ < bz + 1 && a.maxZ > bz
    );
  }
}
