import { Valgorian } from './Valgorian.js';
import { Constituency } from './Constituency.js';
import { PersistentConflict } from './PersistentConflict.js';
import { SIMULATION_CONFIG, FREEDOMS } from './constants.js';

export class ValgorSimulation {
  constructor() {
    this.valgorians = new Map();
    this.constituencies = new Map();
    this.rotation = 0;
    this.conflicts = [];
    this.persistentConflicts = new Map();
    this.separatistMovements = [];
    this.history = [];
    this.initializePopulation(SIMULATION_CONFIG.INITIAL_POPULATION);
  }

  initializePopulation(count) {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * 100;
      const y = Math.random() * 100;
      const age = Math.floor(Math.random() * 100);
      const valgorian = new Valgorian(i, x, y, age);
      
      this.valgorians.set(i, valgorian);
      this.constituencies.set(i, new Constituency(i, [i], this));
    }
  }

  getConstituency(valgorianId) {
    const valgorian = this.valgorians.get(valgorianId);
    if (!valgorian) return null;
    return this.constituencies.get(valgorian.constituency);
  }

  countPersonalConflicts(valgorian) {
    let count = 0;
    this.valgorians.forEach(other => {
      if (other.id !== valgorian.id && valgorian.constituency !== other.constituency) {
        const constituency1 = this.getConstituency(valgorian.id);
        const constituency2 = this.getConstituency(other.id);
        if (constituency1 && constituency2 && constituency1.hasConflictWith(constituency2)) {
          count++;
        }
      }
    });
    return count;
  }

  findNearbyValgorians(valgorian, maxDistance = SIMULATION_CONFIG.CONFLICT_DISTANCE) {
    const nearby = [];
    this.valgorians.forEach(other => {
      if (other.id !== valgorian.id) {
        const distance = Math.sqrt(
          Math.pow(valgorian.x - other.x, 2) + Math.pow(valgorian.y - other.y, 2)
        );
        if (distance <= maxDistance) {
          nearby.push(other);
        }
      }
    });
    return nearby;
  }

  detectConflicts() {
    const newConflicts = [];
    const processedPairs = new Set();

    this.valgorians.forEach(valgorian1 => {
      const nearby = this.findNearbyValgorians(valgorian1);
      
      nearby.forEach(valgorian2 => {
        const pairKey = [valgorian1.id, valgorian2.id].sort().join('-');
        
        if (!processedPairs.has(pairKey) && 
            valgorian1.constituency !== valgorian2.constituency) {
          
          const constituency1 = this.getConstituency(valgorian1.id);
          const constituency2 = this.getConstituency(valgorian2.id);
          
          if (constituency1 && constituency2 && constituency1.hasConflictWith(constituency2)) {
            const conflictFreedoms = this.findConflictingFreedoms(valgorian1, valgorian2);
            if (conflictFreedoms) {
              newConflicts.push({
                valgorian1,
                valgorian2,
                constituency1: constituency1.id,
                constituency2: constituency2.id,
                freedom1: conflictFreedoms.freedom1,
                freedom2: conflictFreedoms.freedom2
              });
            }
            processedPairs.add(pairKey);
          }
        }
      });
    });

    this.updatePersistentConflicts(newConflicts);
  }

  findConflictingFreedoms(valgorian1, valgorian2) {
    const freedoms1 = valgorian1.getCurrentFreedoms();
    const freedoms2 = valgorian2.getCurrentFreedoms();

    for (const freedom1 of freedoms1) {
      for (const freedom2 of freedoms2) {
        if (FREEDOMS[freedom1]?.conflicts?.includes(freedom2)) {
          return { freedom1, freedom2 };
        }
        if (FREEDOMS[freedom2]?.conflicts?.includes(freedom1)) {
          return { freedom1: freedom2, freedom2: freedom1 };
        }
      }
    }
    return null;
  }

  updatePersistentConflicts(newConflicts) {
    const currentConflictKeys = new Set();
    
    newConflicts.forEach(conflict => {
      const key = this.getConflictKey(conflict.valgorian1.id, conflict.valgorian2.id);
      currentConflictKeys.add(key);
      
      if (!this.persistentConflicts.has(key)) {
        this.persistentConflicts.set(key, new PersistentConflict(
          conflict.valgorian1,
          conflict.valgorian2,
          conflict.freedom1,
          conflict.freedom2
        ));
      }
    });

    const resolvedKeys = [];
    this.persistentConflicts.forEach((conflict, key) => {
      if (!currentConflictKeys.has(key)) {
        resolvedKeys.push(key);
      }
    });
    resolvedKeys.forEach(key => this.persistentConflicts.delete(key));

    this.conflicts = Array.from(this.persistentConflicts.values());
  }

  getConflictKey(id1, id2) {
    return [id1, id2].sort().join('-');
  }

  simulateRotation() {
    this.detectConflicts();
    this.processIndividualDecisions();
    
    const conflictsToProcess = this.conflicts.slice(0, 
      Math.ceil(this.conflicts.length * SIMULATION_CONFIG.CONFLICTS_PER_ROTATION));
    
    conflictsToProcess.forEach(persistentConflict => {
      if (this.rotation - persistentConflict.lastResolutionAttempt < SIMULATION_CONFIG.RESOLUTION_COOLDOWN) return;
      
      persistentConflict.lastResolutionAttempt = this.rotation;
      persistentConflict.attempts++;

      const canAttemptMerge = (this.rotation - persistentConflict.lastMergeVoteRotation) >= SIMULATION_CONFIG.MERGE_COOLDOWN;
      
      if (canAttemptMerge && Math.random() > 0.8) {
        const constituency1 = this.getConstituency(persistentConflict.valgorian1.id);
        const constituency2 = this.getConstituency(persistentConflict.valgorian2.id);
        
        if (constituency1 && constituency2) {
          const vote1 = constituency1.voteOnMerge(constituency2);
          const vote2 = constituency2.voteOnMerge(constituency1);
          
          if (vote1 > 0.5 && vote2 > 0.5) {
            this.attemptMerge(constituency1, constituency2);
            persistentConflict.lastMergeVoteRotation = this.rotation;
            return;
          }
        }
        persistentConflict.lastMergeVoteRotation = this.rotation;
      }

      if (Math.random() > 0.4) {
        this.resolveExternalConflict(persistentConflict);
      }
    });

    this.processSeparatistMovements();
    this.updateHappiness();
    this.recordHistory();
    this.rotation++;
  }

  processSeparatistMovements() {
    if (!Array.isArray(this.separatistMovements)) {
      this.separatistMovements = [];
    }

    // Remove old failed movements
    this.separatistMovements = this.separatistMovements.filter(movement => {
      return this.rotation - movement.rotationStarted < 10; // Keep for max 10 rotations
    });

    // Organic movement formation - can happen any rotation, not just every 5
    if (Math.random() < 0.3) { // 30% chance per rotation to check for new movements
      const unhappyValgorians = Array.from(this.valgorians.values())
        .filter(v => v.canAttemptSecession(this.rotation));
      
      if (unhappyValgorians.length >= SIMULATION_CONFIG.SECESSION_MIN_MEMBERS) {
        // Create multiple potential movements from different unhappy groups
        const movements = this.createOrganicMovements(unhappyValgorians);
        movements.forEach(movement => {
          // Check if similar movement already exists
          const similarMovementExists = this.separatistMovements.some(existing => 
            this.areMovementsSimilar(existing, movement)
          );
          
          if (!similarMovementExists) {
            this.separatistMovements.push(movement);
            movement.members.forEach(member => {
              member.lastSecessionAttempt = this.rotation;
            });
          }
        });
      }
    }

    // Process existing movements for voting
    this.separatistMovements.forEach(movement => {
      if (this.rotation - movement.rotationStarted >= 3 && !movement.voted) {
        const constituency = this.getConstituency(movement.members[0].id);
        if (constituency) {
          const vote = constituency.voteOnSecession(movement.members);
          movement.voted = true;
          movement.voteResult = vote;
          
          if (vote > 0.5) {
            this.executeSecession(movement);
            movement.succeeded = true;
          }
        }
      }
    });

    // Remove succeeded movements after execution
    this.separatistMovements = this.separatistMovements.filter(movement => !movement.succeeded);
  }

  createOrganicMovements(unhappyValgorians) {
    const movements = [];
    
    // Group unhappy Valgorians by constituency
    const byConstituency = {};
    unhappyValgorians.forEach(valgorian => {
      if (!byConstituency[valgorian.constituency]) {
        byConstituency[valgorian.constituency] = [];
      }
      byConstituency[valgorian.constituency].push(valgorian);
    });

    // Create movements for constituencies with enough unhappy members
    Object.values(byConstituency).forEach(constituencyMembers => {
      if (constituencyMembers.length >= SIMULATION_CONFIG.SECESSION_MIN_MEMBERS) {
        // Create 1-3 movements per constituency based on size
        const movementCount = Math.min(3, Math.floor(constituencyMembers.length / 3));
        
        for (let i = 0; i < movementCount; i++) {
          // Take a random subset of unhappy members
          const shuffled = [...constituencyMembers].sort(() => 0.5 - Math.random());
          const movementSize = Math.min(
            Math.floor(Math.random() * 5) + 3, // 3-8 members
            shuffled.length
          );
          
          const movement = {
            members: shuffled.slice(0, movementSize),
            rotationStarted: this.rotation,
            constituency: constituencyMembers[0].constituency,
            voted: false,
            succeeded: false
          };
          
          movements.push(movement);
        }
      }
    });

    return movements;
  }

  areMovementsSimilar(movement1, movement2) {
    // Movements are similar if they share most of the same members
    const sharedMembers = movement1.members.filter(m1 => 
      movement2.members.some(m2 => m2.id === m1.id)
    );
    return sharedMembers.length >= Math.min(movement1.members.length, movement2.members.length) * 0.6;
  }

  executeSecession(movement) {
    if (!movement.members || movement.members.length === 0) return;

    const newConstituencyId = Math.max(...Array.from(this.constituencies.keys())) + 1;
    const memberIds = movement.members.map(m => m.id);
    
    movement.members.forEach(member => {
      member.constituency = newConstituencyId;
      if (member.deniedFreedoms.size > 0) {
        const freedomsArray = Array.from(member.deniedFreedoms);
        const freedomToRestore = freedomsArray[Math.floor(Math.random() * freedomsArray.length)];
        member.deniedFreedoms.delete(freedomToRestore);
      }
    });

    this.constituencies.set(newConstituencyId, new Constituency(newConstituencyId, memberIds, this));
  }

  resolveExternalConflict(conflict) {
    const valgorian1 = conflict.valgorian1;
    const valgorian2 = conflict.valgorian2;
    
    const constituency1 = this.getConstituency(valgorian1.id);
    const constituency2 = this.getConstituency(valgorian2.id);

    if (!constituency1 || !constituency2) return;

    const vote1 = this.simulateExternalVote(constituency1, valgorian1, conflict.freedom1);
    const vote2 = this.simulateExternalVote(constituency2, valgorian2, conflict.freedom2);

    if (vote1 > 0.5 && vote2 > 0.5) {
      if (valgorian1.age < valgorian2.age) {
        valgorian1.deniedFreedoms.add(conflict.freedom1);
      } else {
        valgorian2.deniedFreedoms.add(conflict.freedom2);
      }
    } else if (vote1 > 0.5) {
      valgorian1.deniedFreedoms.add(conflict.freedom1);
    } else if (vote2 > 0.5) {
      valgorian2.deniedFreedoms.add(conflict.freedom2);
    }
  }

  simulateExternalVote(constituency, valgorian, freedom) {
    let yesVotes = 0;
    let totalVotes = 0;

    constituency.members.forEach(memberId => {
      const member = this.valgorians.get(memberId);
      if (member) {
        totalVotes++;
        
        if (member.desiredFreedoms.has(freedom)) {
          if (Math.random() > 0.7) yesVotes++;
        } else {
          if (Math.random() > 0.4) yesVotes++;
        }
      }
    });

    return totalVotes > 0 ? yesVotes / totalVotes : 0;
  }

  updateHappiness() {
    this.valgorians.forEach(valgorian => {
      valgorian.happiness = valgorian.calculateHappiness();
    });
  }

  attemptMerge(constituency1, constituency2) {
    const newConstituencyId = Math.max(...Array.from(this.constituencies.keys())) + 1;
    const allMembers = new Set([...constituency1.members, ...constituency2.members]);
    
    allMembers.forEach(memberId => {
      const member = this.valgorians.get(memberId);
      if (member) {
        member.constituency = newConstituencyId;
      }
    });

    this.constituencies.set(newConstituencyId, new Constituency(newConstituencyId, allMembers, this));
    this.constituencies.delete(constituency1.id);
    this.constituencies.delete(constituency2.id);
  }

  recordHistory() {
    let totalHappiness = 0;
    this.valgorians.forEach(valgorian => {
      totalHappiness += valgorian.happiness;
    });
    
    const snapshot = {
      rotation: this.rotation,
      constituencies: this.constituencies.size,
      conflicts: this.persistentConflicts.size,
      separatistMovements: Array.isArray(this.separatistMovements) ? this.separatistMovements.length : 0,
      avgHappiness: totalHappiness / this.valgorians.size
    };
    this.history.push(snapshot);
  }

  processIndividualDecisions() {
    this.valgorians.forEach(valgorian => {
      // Update cooldowns
      if (valgorian.movementCooldown > 0) {
        valgorian.movementCooldown--;
      }

      // Chance to join existing separatist movement (5% per unhappy Valgorian)
      if (valgorian.happiness < 0.6 && Math.random() < 0.05) {
        valgorian.tryJoinSeparatistMovement(this); // Pass 'this' simulation reference
        return;
      }

      if (valgorian.happiness >= 0.7) {
        return; // Skip movement for happy Valgorians
      }

      // Multiple reasons to move:
      
      // 1. Basic unhappiness (increased chance)
      if (valgorian.happiness < 0.7 && Math.random() < 0.15) { // Was 0.08
        valgorian.attemptRandomMove(this);
      }
      
      // 2. Recent conflict victim
      else if (this.isRecentConflictParticipant(valgorian) && Math.random() < 0.25) {
        valgorian.attemptRandomMove(this);
      }
      
      // 3. Join friends/cluster with similar freedoms
      else if (this.shouldClusterWithSimilar(valgorian) && Math.random() < 0.1) {
        this.attemptDirectedMove(valgorian);
      }
      
      // 4. Random exploration (even happy Valgorians move sometimes)
      else if (Math.random() < 0.02) { // 2% chance for random exploration
        valgorian.attemptRandomMove(this);
      }

      // Separatist movement joining (keep existing)
      if (valgorian.happiness < 0.6 && Math.random() < 0.05) {
        valgorian.tryJoinSeparatistMovement(this);
      }
    });
  }

  tryJoinSeparatistMovement(valgorian) {
    const compatibleMovements = this.separatistMovements.filter(movement => 
      movement.constituency === valgorian.constituency &&
      !movement.members.includes(valgorian)
    );
    
    if (compatibleMovements.length > 0) {
      const chosenMovement = compatibleMovements[Math.floor(Math.random() * compatibleMovements.length)];
      chosenMovement.members.push(valgorian);
      valgorian.lastSecessionAttempt = this.rotation;
    }
  }
  // Helper methods for new movement triggers
  isRecentConflictParticipant(valgorian) {
    return Array.from(this.persistentConflicts.values()).some(conflict => 
      (conflict.valgorian1.id === valgorian.id || conflict.valgorian2.id === valgorian.id) &&
      conflict.attempts > 2
    );
  }

  shouldClusterWithSimilar(valgorian) {
    const nearby = this.findNearbyValgorians(valgorian, 15);
    const similarCount = nearby.filter(other => 
      other.constituency !== valgorian.constituency &&
      this.calculateFreedomSimilarity(valgorian, other) > 0.8
    ).length;
    
    return similarCount >= 2; // Move toward areas with similar-minded Valgorians
  }

  // In ValgorSimulation.js - update attemptDirectedMove
  attemptDirectedMove(valgorian) {
    // Find constituencies with high freedom compatibility
    const compatibleAreas = this.findCompatibleAreas(valgorian);
    if (compatibleAreas.length > 0) {
      const target = compatibleAreas[Math.floor(Math.random() * compatibleAreas.length)];
      // Move toward the compatible area
      valgorian.x = Math.max(0, Math.min(100, target.x + (Math.random() - 0.5) * 10));
      valgorian.y = Math.max(0, Math.min(100, target.y + (Math.random() - 0.5) * 10));
      valgorian.lastMoveAttempt = this.rotation;
      valgorian.movementCooldown = 1;
      
      // NEW: Restore freedom for directed moves too
      if (valgorian.deniedFreedoms.size > 0) {
        const freedomsArray = Array.from(valgorian.deniedFreedoms);
        const freedomToRestore = freedomsArray[Math.floor(Math.random() * freedomsArray.length)];
        valgorian.deniedFreedoms.delete(freedomToRestore);
        console.log(`Valgorian ${valgorian.id} regained freedom: ${freedomToRestore} by moving to compatible area`);
      }
    } else {
      // Fall back to random move (which will also restore freedom)
      valgorian.attemptRandomMove(this);
    }
  }

  findCompatibleAreas(valgorian) {
    const areas = [];
    this.constituencies.forEach(constituency => {
      if (constituency.id !== valgorian.constituency) {
        const compatibility = this.calculateConstituencyCompatibility(valgorian, constituency);
        if (compatibility > 0.7) {
          // Get average position of constituency members
          let totalX = 0, totalY = 0, count = 0;
          constituency.members.forEach(memberId => {
            const member = this.valgorians.get(memberId);
            if (member) {
              totalX += member.x;
              totalY += member.y;
              count++;
            }
          });
          if (count > 0) {
            areas.push({
              x: totalX / count,
              y: totalY / count,
              compatibility: compatibility
            });
          }
        }
      }
    });
    return areas;
  }

  calculateConstituencyCompatibility(valgorian, constituency) {
    let totalSimilarity = 0;
    let count = 0;
    
    constituency.members.forEach(memberId => {
      const member = this.valgorians.get(memberId);
      if (member && member.id !== valgorian.id) {
        totalSimilarity += this.calculateFreedomSimilarity(valgorian, member);
        count++;
      }
    });
    
    return count > 0 ? totalSimilarity / count : 0;
  }

  calculateFreedomSimilarity(valgorian1, valgorian2) {
    const freedoms1 = valgorian1.getCurrentFreedoms();
    const freedoms2 = valgorian2.getCurrentFreedoms();
    
    const intersection = new Set([...freedoms1].filter(x => freedoms2.has(x)));
    const union = new Set([...freedoms1, ...freedoms2]);
    
    return union.size > 0 ? intersection.size / union.size : 0;
  }
}
