/** Resource types in the game */
export enum ResourceType {
  Earth = "earth",
  Stone = "stone",
  Clay = "clay",
  Copper = "copper",
  Energy = "energy",
}

/** Icon file mapping for each resource */
export const ResourceIcon: Record<ResourceType, string> = {
  [ResourceType.Earth]: "res_earth",
  [ResourceType.Stone]: "res_stone",
  [ResourceType.Clay]: "res_water",
  [ResourceType.Copper]: "res_fire",
  [ResourceType.Energy]: "res_hydrogen",
};

/** Display names */
export const ResourceName: Record<ResourceType, string> = {
  [ResourceType.Earth]: "Earth",
  [ResourceType.Stone]: "Stone",
  [ResourceType.Clay]: "Clay",
  [ResourceType.Copper]: "Copper",
  [ResourceType.Energy]: "Energy",
};

/** Color tints per resource */
export const ResourceColor: Record<ResourceType, number> = {
  [ResourceType.Earth]: 0x8b6914,
  [ResourceType.Stone]: 0xaaaaaa,
  [ResourceType.Clay]: 0x6699cc,
  [ResourceType.Copper]: 0xff8844,
  [ResourceType.Energy]: 0xffdd44,
};
