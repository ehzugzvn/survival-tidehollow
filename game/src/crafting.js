// Recipes: spend one resource to save another. Wood and fibre become
// shelter and light; shells become a weapon; a crab at a lit torch becomes
// a real meal. Structures are placed in the world; items go to Mira.
export const RECIPES = [
  {
    id: 'hut',
    name: 'Stilt Hut',
    cost: { wood: 8, fiber: 4 },
    desc: 'Safe platform on poles — mirejaws keep away.',
    place: 'hut',
  },
  {
    id: 'trap',
    name: 'Fish Trap',
    cost: { wood: 4, fiber: 2 },
    desc: 'Catches a crab about every 25 s.',
    place: 'trap',
  },
  {
    id: 'torch',
    name: 'Torch',
    cost: { wood: 2, fiber: 1 },
    desc: 'Light for the night. Mirejaws keep back.',
    item: 'torch',
  },
  {
    id: 'harpoon',
    name: 'Harpoon',
    cost: { wood: 3, shell: 2 },
    desc: 'Longer reach, harder hits.',
    item: 'harpoon',
  },
  {
    id: 'cooked',
    name: 'Cooked Crab',
    cost: { crab: 1 },
    desc: 'Needs a lit torch. +40 hunger, +8 health.',
    item: 'cooked',
    needsFire: true,
  },
];

const COST_NAMES = { wood: 'driftwood', shell: 'shell', crab: 'crab', fruit: 'fruit', fiber: 'fibre' };

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([k, v]) => `${v} ${COST_NAMES[k]}`)
    .join(' + ');
}

export function canCraft(recipe, game) {
  const p = game.player;
  if (recipe.needsFire && !p.torchLit) return 'You need a lit torch to cook.';
  if (recipe.item === 'torch' && p.torchLit) return 'You already carry a lit torch.';
  if (recipe.item === 'harpoon' && p.hasHarpoon) return 'You already carry a harpoon.';
  for (const [k, v] of Object.entries(recipe.cost)) {
    if ((p.inv[k] || 0) < v) return `Need ${v} ${COST_NAMES[k]} (have ${p.inv[k] || 0}).`;
  }
  return null;
}

function pay(recipe, p) {
  for (const [k, v] of Object.entries(recipe.cost)) p.inv[k] -= v;
}

// Craft by recipe id. Returns a log message for the HUD.
export function craft(game, id) {
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return null;
  const p = game.player;
  const blocked = canCraft(recipe, game);
  if (blocked) return blocked;
  pay(recipe, p);
  if (recipe.place === 'hut') {
    game.structures.push({ kind: 'hut', x: p.x, y: p.y - 10 });
    game.hutsBuilt += 1;
    return 'Built a stilt hut — safe ground above the rising water.';
  }
  if (recipe.place === 'trap') {
    game.structures.push({ kind: 'trap', x: p.x, y: p.y, timer: 25, stored: 0, caught: 0 });
    return 'Set a fish trap in the shallows. Check it soon.';
  }
  if (recipe.item === 'torch') {
    p.torchLit = true;
    return 'Lit a torch. The dark pulls back — and so do the mirejaws.';
  }
  if (recipe.item === 'harpoon') {
    p.hasHarpoon = true;
    return 'Crafted a harpoon. Click a mirejaw to strike it.';
  }
  if (recipe.item === 'cooked') {
    p.inv.cooked += 1;
    return 'Cooked crab +1. Eat it from the hotbar (slot 4, then Q).';
  }
  return null;
}
