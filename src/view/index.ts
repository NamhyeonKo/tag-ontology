// Editor-shared entry point (tag-ontology/view): pure view logic for the Obsidian plugin and the VS Code extension. No Node, Obsidian or VS Code imports.
export * from './hierarchy.ts';
export * from './colors.ts';
export * from './layout.ts';
export * from './mindmap-layout.ts';
export { arrowAt, cameraDepth, fitView, fogRange, labelBounds, labelScale, springBack } from './geometry3d.ts';
export type { Point as Point3D } from './geometry3d.ts';
export * from './explorer-card.ts';
export * from './check.ts';
