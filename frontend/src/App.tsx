import { useEffect, useState } from "react";

type Health = {
  status: string;
  database: string;
};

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

  return (
    <main className="shell">
      <section className="card" aria-labelledby="page-title">
        <p className="eyebrow">KC Management System</p>
        <h1 id="page-title">Development setup</h1>
        <p className="intro">
          React is running. This page checks the PHP API and database
          connection.
        </p>
        <div className="status" role="status" aria-live="polite">
          {health ? (
            <>
              <span className="indicator indicator-ok" />
              PHP API: {health.status} · Database: {health.database}
            </>
          ) : error ? (
            <>
              <span className="indicator indicator-error" />
              Setup check failed: {error}
            </>
          ) : (
            <>
              <span className="indicator indicator-pending" />
              Checking the PHP API and database…
            </>
          )}
        </div>
      </section>
    </main>
  );
}
