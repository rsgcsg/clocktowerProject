export interface DatabaseHealth {
  ok: boolean;
  provider: "postgresql";
}

export function getDatabaseHealthPlaceholder(): DatabaseHealth {
  return {
    ok: true,
    provider: "postgresql"
  };
}

