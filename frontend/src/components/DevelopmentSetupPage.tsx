export type Health = {
  status: string;
  database: string;
};

type DevelopmentSetupPageProps = {
  health: Health | null;
  error: string | null;
};

export function DevelopmentSetupPage({
  health,
  error,
}: DevelopmentSetupPageProps) {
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
