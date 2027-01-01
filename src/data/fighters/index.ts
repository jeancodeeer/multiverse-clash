import type { FighterDefinition, UniverseId } from '../../types/combat';
import { ANIMATION_FIGHTERS } from './animation';
import { ANIME_FIGHTERS } from './anime';
import { CULTURE_FIGHTERS } from './culture';
import { EXPANSION_FIGHTERS } from './expansion';
import { EXPANSION2_FIGHTERS } from './expansion2';
import { FNAF_FIGHTERS } from './fnaf';
import { GAME_FIGHTERS } from './games';
import { MARVEL_FIGHTERS } from './marvel';
import { NOTAKUNA_FIGHTERS } from './notakuna';

// Modular fighter registry: adding new fighters never requires engine edits
const registry: FighterDefinition[] = [
  ...NOTAKUNA_FIGHTERS,
  ...MARVEL_FIGHTERS,
  ...ANIME_FIGHTERS,
  ...GAME_FIGHTERS,
  ...ANIMATION_FIGHTERS,
  ...CULTURE_FIGHTERS,
  ...EXPANSION_FIGHTERS,
  ...FNAF_FIGHTERS,
  ...EXPANSION2_FIGHTERS,
];

const byId = new Map<string, FighterDefinition>();
for (const f of registry) {
  byId.set(f.id, f);
}

export function getAllFighters(): FighterDefinition[] {
  return registry;
}

export function getFighterById(id: string): FighterDefinition {
  return byId.get(id) ?? registry[0];
}

export function getFightersByUniverse(universe: UniverseId | 'all'): FighterDefinition[] {
  if (universe === 'all') return registry;
  return registry.filter((f) => f.universe === universe);
}

export function registerFighter(def: FighterDefinition): void {
  if (byId.has(def.id)) return;
  registry.push(def);
  byId.set(def.id, def);
}
