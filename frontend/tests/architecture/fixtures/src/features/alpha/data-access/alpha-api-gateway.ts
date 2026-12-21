type Rpc = { call(operation: string, body: object): Promise<unknown> };

export async function loadAlpha(rpc: Rpc): Promise<void> {
  // Allowed: the feature's own operations, also as a type.
  await rpc.call("v1/alpha.get", {});
  const operation: "v2/alpha.list" = "v2/alpha.list";
  await rpc.call(operation, {});
  // Forbidden: another feature's operations.
  await rpc.call("v1/beta.get", {});
  await rpc.call(`v1/alphaBeta.get`, {});
  // Allowed: strings that are no operation names.
  await rpc.call("alpha.get", {});
}
