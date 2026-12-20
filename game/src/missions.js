// Twelve sorties over six islands in four weathers. Each mission is a
// different decision: thread rings, drop cargo, land in weather, tour peaks.

export const MISSION_TYPES = {
  rings: { label: 'Ring Race', icon: '◎' },
  cargo: { label: 'Cargo Drop', icon: '▣' },
  landing: { label: 'Precision Landing', icon: '⇓' },
  tour: { label: 'Island Tour', icon: '✈' },
  storm: { label: 'Storm Landing', icon: '⛈' },
  aurora: { label: 'Aurora Run', icon: '✦' },
};

export const MISSIONS = [
  { id: 1, name: 'First Light Circuit', type: 'rings', from: 'prime', to: 'lantern', weather: 'golden', rings: 6, cargo: 0, reward: 300, par: 150,
    brief: 'Thread 6 golden rings from Aurora Prime to Lantern Shoal, then land on the strip.' },
  { id: 2, name: 'Harbor Post', type: 'cargo', from: 'prime', to: 'coral', weather: 'golden', rings: 0, cargo: 3, reward: 420, par: 180,
    brief: 'Drop 3 mail crates into the Coral Atoll lagoon target. Low and slow wins.' },
  { id: 3, name: 'Ember Approach', type: 'landing', from: 'prime', to: 'ember', weather: 'dusk', rings: 3, cargo: 0, reward: 520, par: 200,
    brief: 'Cross to Ember Cay at dusk and put her down gently on the volcano strip.' },
  { id: 4, name: 'Vesper Overflight', type: 'tour', from: 'lantern', to: 'vesper', weather: 'golden', rings: 5, cargo: 0, reward: 600, par: 210,
    brief: 'Tour the snow peak: 5 rings around Vesper, mind the thin air and the stall.' },
  { id: 5, name: 'Lantern Keeper', type: 'cargo', from: 'lantern', to: 'stormrest', weather: 'dusk', rings: 0, cargo: 4, reward: 700, par: 220,
    brief: 'Four crates of lamp oil for Stormrest. The cliff target forgives nothing.' },
  { id: 6, name: 'Stormrest Gale', type: 'storm', from: 'coral', to: 'stormrest', weather: 'storm', rings: 4, cargo: 0, reward: 900, par: 230,
    brief: 'A storm front is sitting on Stormrest. Thread 4 rings and land in the gale.' },
  { id: 7, name: 'Golden Hour Grand Prix', type: 'rings', from: 'ember', to: 'prime', weather: 'golden', rings: 8, cargo: 0, reward: 1000, par: 190,
    brief: 'The archipelago classic: 8 rings Ember Cay to Aurora Prime against the clock.' },
  { id: 8, name: 'Atoll Relief', type: 'cargo', from: 'prime', to: 'coral', weather: 'storm', rings: 0, cargo: 5, reward: 1100, par: 240,
    brief: 'Five relief crates into the atoll lagoon while the storm shoves you sideways.' },
  { id: 9, name: 'Peak to Peak', type: 'tour', from: 'vesper', to: 'ember', weather: 'dusk', rings: 7, cargo: 0, reward: 1250, par: 260,
    brief: 'Snow peak to volcano crater at violet dusk. Fuel is a decision, not a gauge.' },
  { id: 10, name: 'Night Mail', type: 'aurora', from: 'prime', to: 'lantern', weather: 'aurora', rings: 6, cargo: 2, reward: 1400, par: 250,
    brief: 'Under the aurora: 6 rings, 2 crates for the lighthouse, land by edge lights.' },
  { id: 11, name: 'The Long Crossing', type: 'tour', from: 'stormrest', to: 'vesper', weather: 'golden', rings: 8, cargo: 2, reward: 1600, par: 300,
    brief: 'The whole map in one sortie. Refuel on any strip or swim home.' },
  { id: 12, name: 'Aurora Crown', type: 'aurora', from: 'ember', to: 'prime', weather: 'aurora', rings: 10, cargo: 3, reward: 2200, par: 320,
    brief: 'Ten rings, three crates, one crown. The sortie pilots tell stories about.' },
];

export function missionById(id) {
  return MISSIONS.find((mission) => mission.id === id) || MISSIONS[0];
}

export function objectiveText(state) {
  const mission = state.mission;
  const ringsLeft = state.rings.filter((ring) => !ring.passed).length;
  if (state.phase === 'landed') return 'LANDED — SORTIE COMPLETE';
  if (state.phase === 'crashed') return 'AIRCRAFT DOWN — PRESS R TO FLY AGAIN';
  if (ringsLeft > 0) {
    const done = state.rings.length - ringsLeft;
    return `RING ${done + 1}/${state.rings.length} — THREAD THE GOLDEN RING`;
  }
  if (state.cargo > 0 && state.cargoDelivered < mission.cargo) {
    return `CARGO ${state.cargoDelivered}/${mission.cargo} — DROP WITH SPACE OVER THE TARGET`;
  }
  return 'LAND ON THE RUNWAY — GENTLE, ALIGNED, SLOW';
}

export function scoreSortie(state) {
  const mission = state.mission;
  const ringPoints = state.rings.filter((ring) => ring.passed).length * 150;
  const cargoPoints = state.cargoDelivered * 220;
  const landingPoints = Math.round(state.landingScore || 0);
  const hullBonus = Math.round(state.hull * 2);
  const timeBonus = Math.max(0, Math.round((mission.par - state.elapsed) * 3));
  return {
    ringPoints, cargoPoints, landingPoints, hullBonus, timeBonus,
    total: ringPoints + cargoPoints + landingPoints + hullBonus + timeBonus,
    credits: Math.round(mission.reward * (0.4 + 0.6 * Math.min(1, (ringPoints + cargoPoints + landingPoints) / 1600))),
  };
}

export function medalForScore(total) {
  if (total >= 2600) return 'GOLD';
  if (total >= 1800) return 'SILVER';
  if (total >= 1000) return 'BRONZE';
  return '—';
}
