// Direct translation of MotelExpedition.h, MotelExpeditionWorld.cpp and
// MotelExpeditionStation.cpp. This state belongs to one match, never a profile.
export const QUEST_FLAGS = Object.freeze({ Started: 1, First: 2, Second: 4, Complete: 8 });
export const QUEST_CHARGE_NEEDED = 4;
export const QUEST_CHARGE_RADIUS = 8.5;
export const QUEST_NAMES = ['Dead Circuit', 'Living Battery', 'Lost Frequency'];
const ATLAS_REWARDS = { Inbetween: 'RealityFracture', Vertigo: 'GravityBreaker', TerminalZero: 'Railstorm' };

function seedValue(seed) {
  if (Number.isInteger(Number(seed))) return Number(seed) >>> 0;
  let value = 2166136261;
  for (const ch of String(seed)) value = Math.imul(value ^ ch.charCodeAt(0), 16777619);
  return value >>> 0;
}

export class NativeQuest {
  constructor(seed, venue = 'Motel') {
    this.seed = seedValue(seed);
    this.venue = venue;
    this.family = ((Math.imul(this.seed, 0x9e3779b9) + 17) >>> 0) % 3;
    this.tune = 1 + ((this.seed >>> 5) % 3);
    this.flags = 0;
    this.charge = 0;
    this.setting = 0;
  }

  get name() { return QUEST_NAMES[this.family]; }
  get started() { return !!(this.flags & QUEST_FLAGS.Started); }
  get completed() { return !!(this.flags & QUEST_FLAGS.Complete); }
  get rewardWeapon() { return ATLAS_REWARDS[this.venue] || 'Fracture'; }
  get queueBoss() { return !!ATLAS_REWARDS[this.venue]; }
  get chargeActive() { return this.family === 1 && (this.flags & 14) === 6; }

  hint({ input = 'the auxiliary panel', output = 'the service relay' } = {}) {
    if (this.family === 0) return `Close both circuits: ${input} and ${output}. Transmit at dispatch with power on.`;
    if (this.family === 1) return `Recover a cell at ${input}. Arm ${output}, then defeat four near its relay.`;
    return `Read the tuning plate at ${input}. Set the dial at ${output}, then transmit at dispatch.`;
  }

  prompt(index, { power = false } = {}) {
    const first = !!(this.flags & 2), second = !!(this.flags & 4);
    if (this.completed) return 'Transmission acknowledged';
    if (index === 0) {
      if (!this.started) return `Listen to ${this.name}`;
      if (this.family === 0 && first && second) return power ? 'Transmit closed circuit' : 'Restore the mains to transmit';
      if (this.family === 2 && first) return 'Transmit selected frequency';
      return 'Replay dispatch clue';
    }
    if (!this.started) return 'Awaiting dispatch signal';
    if (this.family === 0) return (index === 1 ? first : second) ? 'Circuit closed' : 'Close auxiliary circuit';
    if (index === 1 && this.family === 1) return first ? 'Cell collected' : 'Recover charge cell';
    if (index === 1) return `Read tuning plate · Channel ${this.tune}`;
    if (!first) return this.family === 1 ? 'Recover the cell first' : 'Find the tuning plate first';
    if (this.family === 2) return `Turn dial · Channel ${this.setting}`;
    if (!second) return 'Install charge cell';
    return this.charge >= QUEST_CHARGE_NEEDED ? 'Discharge cell and claim prototype' : `Charge relay · ${this.charge} of ${QUEST_CHARGE_NEEDED} nearby kills`;
  }

  objective({ power = false } = {}) {
    if (this.completed) return 'Transmission acknowledged · Survive the night';
    if (!this.started) return 'Listen to the dispatch receiver';
    const first = !!(this.flags & 2), second = !!(this.flags & 4);
    if (this.family === 0) return !first || !second ? `Close auxiliary circuits · ${Number(first) + Number(second)}/2` : power ? 'Return to dispatch and transmit' : 'Restore power, then transmit at dispatch';
    if (this.family === 1) return !first ? 'Recover the charge cell' : !second ? 'Install the cell at the service relay' : this.charge < 4 ? `Charge the service relay · ${this.charge}/4 nearby kills` : 'Discharge the service relay';
    return !first ? 'Read the tuning plate' : this.setting !== this.tune ? `Set the remote dial to channel ${this.tune}` : 'Return to dispatch and transmit';
  }

  // Call only for a credited enemy death. Distance is planar and sameRoom comes
  // from the layout's room lookup, matching AMotelRoom::ChargeQuest.
  recordKill({ distance, sameRoom }) {
    if (!this.chargeActive || this.charge >= QUEST_CHARGE_NEEDED || !sameRoom || !Number.isFinite(distance) || distance > QUEST_CHARGE_RADIUS) return false;
    this.charge++;
    return true;
  }

  interact(index, { power = false, labels, claimReward = () => true } = {}) {
    const result = (changed, message, extra = {}) => ({ changed, message, complete: this.completed, reward: null, queueBoss: false, ...extra });
    if (!Number.isInteger(index) || index < 0 || index > 2) return result(false, 'Unknown dispatch panel');
    if (this.completed) return result(false, 'Transmission acknowledged');
    const finish = () => {
      if (!claimReward(this.rewardWeapon)) return result(false, 'Your weapon must be available before claiming the prototype');
      this.flags |= QUEST_FLAGS.Complete;
      return result(true, 'Transmission received. Prototype released.', { reward: this.rewardWeapon, queueBoss: this.queueBoss, sound: 'Upgrade' });
    };
    if (index === 0) {
      if (!this.started) this.flags |= QUEST_FLAGS.Started;
      else if (this.family === 0 && (this.flags & 6) === 6 && power) return finish();
      else if (this.family === 2 && (this.flags & 2) && this.setting === this.tune) return finish();
      return result(true, this.hint(labels), { sound: 'Door' });
    }
    if (!this.started) return result(false, 'Awaiting dispatch signal');
    if (this.family === 1 && index === 2 && (this.flags & 4)) return this.charge >= 4 ? finish() : result(false, this.prompt(index));
    if (index === 2 && this.family !== 0 && !(this.flags & 2)) return result(false, this.prompt(index));
    if (this.family === 2 && index === 2) {
      this.setting = this.setting % 3 + 1;
      this.flags |= QUEST_FLAGS.Second;
      return result(true, `Channel ${this.setting} selected. Transmit at dispatch.`, { sound: 'Power' });
    }
    const bit = index === 1 ? QUEST_FLAGS.First : QUEST_FLAGS.Second;
    if (this.family === 2 && index === 1) {
      this.flags |= bit;
      return result(true, `Engraved frequency: channel ${this.tune}. Set the remote dial.`, { sound: 'Power' });
    }
    if (this.flags & bit) return result(false, this.prompt(index));
    this.flags |= bit;
    return result(true, this.family === 0 ? 'Circuit closed.' : index === 1 ? 'Charge cell recovered.' : 'Cell armed. Defeat four near the relay.', { sound: 'Power' });
  }
}
