export class PersistentConflict {
  constructor(valgorian1, valgorian2, freedom1, freedom2) {
    this.valgorian1 = valgorian1;
    this.valgorian2 = valgorian2;
    this.freedom1 = freedom1;
    this.freedom2 = freedom2;
    this.rotationStarted = 0;
    this.attempts = 0;
    this.lastMergeVoteRotation = -5;
    this.lastResolutionAttempt = -1;
  }
}
