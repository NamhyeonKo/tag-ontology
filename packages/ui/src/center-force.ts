export function centerForceStrength(slider: number): number {
  // Match the nonlinear center-force slider in Obsidian's Graph view.
  return (0.01 ** (1 - slider) - 0.01) / 0.99;
}
