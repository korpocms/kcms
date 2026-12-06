import { useEffect, useState } from "react";
import {
  DevelopmentSetupPage,
  type Health,
} from "./components/DevelopmentSetupPage";

export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then(async (response) => {
        if (!response.ok) throw new Error(`API returned ${response.status}`);
        return (await response.json()) as Health;
      })
      .then(setHealth)
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error ? cause.message : "Could not reach the API",
        );
      });
  }, []);

  return <DevelopmentSetupPage health={health} error={error} />;
}
