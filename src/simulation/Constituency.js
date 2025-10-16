import { COLORS, FREEDOMS } from './constants.js';

export class Constituency {
  constructor(id, members, simulationRef) {
    this.id = id;
    this.members = new Set(members);
    this.color = COLORS[id % COLORS.length];
    this.simulationRef = simulationRef;
  }

  getSize() {
    return this.members.size;
  }

  getFreedomDistribution() {
    const distribution = {};
    Object.keys(FREEDOMS).forEach(freedom => {
      distribution[freedom] = 0;
    });

    this.members.forEach(memberId => {
      const member = this.simulationRef?.valgorians?.get(memberId);
      if (member) {
        member.getCurrentFreedoms().forEach(freedom => {
          distribution[freedom]++;
        });
      }
    });
    return distribution;
  }

  hasConflictWith(otherConstituency) {
    for (const memberId of this.members) {
      const member = this.simulationRef?.valgorians?.get(memberId);
      if (!member) continue;
      
      for (const otherMemberId of otherConstituency.members) {
        const otherMember = this.simulationRef?.valgorians?.get(otherMemberId);
        if (!otherMember) continue;
        
        if (this.hasFreedomConflict(member, otherMember)) {
          return true;
        }
      }
    }
    return false;
  }

  hasFreedomConflict(valgorian1, valgorian2) {
    const freedoms1 = valgorian1.getCurrentFreedoms();
    const freedoms2 = valgorian2.getCurrentFreedoms();

    for (const freedom1 of freedoms1) {
      for (const freedom2 of freedoms2) {
        if (FREEDOMS[freedom1]?.conflicts?.includes(freedom2) || 
            FREEDOMS[freedom2]?.conflicts?.includes(freedom1)) {
          return true;
        }
      }
    }
    return false;
  }

  voteOnMerge(otherConstituency) {
    let yesVotes = 0;
    let totalVotes = 0;

    this.members.forEach(memberId => {
      const member = this.simulationRef?.valgorians?.get(memberId);
      if (member) {
        totalVotes++;
        const personalConflicts = this.simulationRef?.countPersonalConflicts?.(member) || 0;
        const willReduceConflicts = personalConflicts > 2;
        const constituencySize = this.getSize();
        const willCreateLargeGroup = constituencySize + otherConstituency.getSize() > 50;
        
        if (willReduceConflicts && !willCreateLargeGroup && Math.random() > 0.4) {
          yesVotes++;
        } else if (Math.random() > 0.7) {
          yesVotes++;
        }
      }
    });

    return totalVotes > 0 ? yesVotes / totalVotes : 0;
  }

  voteOnSecession(separatistMembers) {
    let yesVotes = 0;
    let totalVotes = 0;

    this.members.forEach(memberId => {
      const member = this.simulationRef?.valgorians?.get(memberId);
      if (member && !separatistMembers.includes(member)) {
        totalVotes++;
        const sharedFreedoms = this.countSharedFreedoms(member, separatistMembers);
        if (sharedFreedoms < 2) {
          yesVotes++;
        } else if (Math.random() > 0.8) {
          yesVotes++;
        }
      }
    });

    return totalVotes > 0 ? yesVotes / totalVotes : 0;
  }

  countSharedFreedoms(member, separatistMembers) {
    let sharedCount = 0;
    separatistMembers.forEach(sep => {
      sep.getCurrentFreedoms().forEach(freedom => {
        if (member.getCurrentFreedoms().has(freedom)) {
          sharedCount++;
        }
      });
    });
    return sharedCount;
  }
}
