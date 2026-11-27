// Wiki settings. Edit, then run site/publish.ps1.
window.WIKI_CONFIG = {
  title: "Melvor Tracker",
  repo: "jakixelo/melvor-wiki",  // the private GitHub repository with the data
  branch: "data",                // the branch the mod pushes to (notes are saved there too)
  players: ["jakub", "xoudusz", "carryd", "friend2"], // the "player" names from each mod's config.json

  // Categories come from the game's own data (item kind, slots, skills, bonuses). Optional extra groups of your
  // own, matched against an item's name and game data, show up under "Custom". Example:
  //   { name: "Glowing things", match: "glow|luminous" },
  categories: [],
};
