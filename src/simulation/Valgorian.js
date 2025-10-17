// src/simulation/Valgorian.js
import { FREEDOMS } from './constants.js';

export class Valgorian {
  constructor(id, x, y, age) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.age = age;
    this.desiredFreedoms = this.generateRandomFreedoms();
    this.deniedFreedoms = new Set();
    this.constituency = id;
    this.happiness = 1;
    this.lastSecessionAttempt = -5;
    this.lastMoveAttempt = -3; // NEW: Track last move attempt
    this.movementCooldown = 0; // NEW: Movement cooldown counter
  }

  generateRandomFreedoms() {
    const freedomKeys = Object.keys(FREEDOMS);
    const count = Math.floor(Math.random() * 3) + 2;
    const shuffled = [...freedomKeys].sort(() => 0.5 - Math.random());
    return new Set(shuffled.slice(0, count));
  }

  getCurrentFreedoms() {
    return new Set([...this.desiredFreedoms].filter(f => !this.deniedFreedoms.has(f)));
  }

  calculateHappiness() {
    if (this.desiredFreedoms.size === 0) return 1;
    return 1 - (this.deniedFreedoms.size / this.desiredFreedoms.size);
  }

  canAttemptSecession(currentRotation) {
    return this.happiness < 0.6 && (this.lastSecessionAttempt + 5) <= currentRotation;
  }

  // NEW: Check if this Valgorian should consider moving
  shouldConsiderMoving(currentRotation) {
    return this.happiness < 0.5 && 
           (currentRotation - this.lastMoveAttempt >= 3) &&
           this.movementCooldown <= 0;
  }

attemptRandomMove(simulation) {
  this.x = Math.max(0, Math.min(100, this.x + (Math.random() - 0.5) * 25));
  this.y = Math.max(0, Math.min(100, this.y + (Math.random() - 0.5) * 25));
  this.lastMoveAttempt = simulation.rotation;
  this.movementCooldown = 1;
  
  // NEW: Restore a random denied freedom when moving away from conflict
  if (this.deniedFreedoms.size > 0) {
    const freedomsArray = Array.from(this.deniedFreedoms);
    const freedomToRestore = freedomsArray[Math.floor(Math.random() * freedomsArray.length)];
    this.deniedFreedoms.delete(freedomToRestore);
    
    // Optional: Log the freedom restoration for debugging
    console.log(`Valgorian ${this.id} regained freedom: ${freedomToRestore} by moving`);
  }
  
  return true;
}

  // NEW: Simplified method to try joining separatist movements
  tryJoinSeparatistMovement(simulation) { // ADDED simulation parameter
    if (!simulation.separatistMovements || simulation.separatistMovements.length === 0) {
      return false;
    }

    const compatibleMovements = simulation.separatistMovements.filter(movement => 
      movement.constituency === this.constituency &&
      !movement.members.includes(this)
    );
    
    if (compatibleMovements.length > 0) {
      const chosenMovement = compatibleMovements[Math.floor(Math.random() * compatibleMovements.length)];
      chosenMovement.members.push(this);
      this.lastSecessionAttempt = simulation.rotation;
      return true;
    }
    return false;
  }
}
