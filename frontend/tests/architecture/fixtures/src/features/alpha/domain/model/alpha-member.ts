// Forbidden: mutable properties and collections in the internal model.
export type AlphaMember = {
  name: string;
  readonly roles: string[];
  readonly scores: Map<string, number>;
  readonly labels: Record<string, string>;
  readonly history: ReadonlyArray<string[]>;
};

export interface AlphaGroup {
  readonly members: readonly AlphaMember[];
  title: string;
}

export class AlphaBadge {
  readonly colors: Array<string> = [];

  constructor(public label: string) {}

  set color(color: string) {
    this.label = color;
  }
}
