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
}
