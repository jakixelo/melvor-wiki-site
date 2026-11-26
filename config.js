// Wiki settings. Edit, then commit to the main branch.
window.WIKI_CONFIG = {
  title: "Our Melvor Wiki",
  repo: "jakixelo/melvor-wiki",  // the private GitHub repository
  branch: "data",                // the branch the mod pushes to (notes are saved there too)
  players: ["jakub", "friend1", "friend2"], // the "player" names from each mod's config.json

  // Extra categories, matched against an item's name, bank tags and the game's own data for it
  // (slot, item type, capabilities...). Add your own: { name, match: "regex", group }.
  categories: [
    { name: "Light sources", match: "lantern|torch|candle|lamp|light ?source|lightsource|\\blit\\b", group: "Equipment" },
    { name: "Weapons",       match: "slot\\W*weapon|sword|dagger|scimitar|bow\\b|crossbow|staff|wand|spear|javelin|hammer|axe\\b|mace", group: "Equipment" },
    { name: "Armour",        match: "slot\\W*(helmet|head|body|chest|legs|boots|feet|gloves|hands|shield)|platebody|platelegs|helmet|boots|gloves|shield|defender", group: "Equipment" },
    { name: "Jewellery",     match: "slot\\W*(ring|amulet|neck)|\\bring\\b|amulet|necklace", group: "Equipment" },
    { name: "Capes",         match: "slot\\W*cape|\\bcape\\b", group: "Equipment" },
    { name: "Ammunition",    match: "slot\\W*(ammo|quiver)|arrows\\b|bolts\\b|knives\\b", group: "Equipment" },
    { name: "Tools",         match: "toolbelt|pickaxe|hatchet|fishing rod|harpoon|gloves (i|ii|iii)", group: "Equipment" },
    { name: "Food",          match: "foodcapability|\\bfood\\b|\\bpie\\b|cooked", group: "Consumables" },
    { name: "Potions",       match: "potion", group: "Consumables" },
    { name: "Runes",         match: "\\brune\\b|runes\\b", group: "Resources" },
    { name: "Bones",         match: "burycapability|\\bbones?\\b", group: "Resources" },
    { name: "Fish",          match: "^raw |fish|minnow|shrimp|trout|salmon|lobster|shark|mullet", group: "Resources" },
    { name: "Logs",          match: "\\blogs?\\b", group: "Resources" },
    { name: "Ores & bars",   match: "\\bore\\b|\\bbar\\b|\\bcoal\\b", group: "Resources" },
    { name: "Glowing",       match: "glow|moonlight|luminous|radiant", group: "Themes" },
    { name: "Chests & boxes", match: "openablecapability|chest|casket|box\\b", group: "Consumables" },
  ],
};
