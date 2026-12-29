<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Http\PublicApi\Response;

/**
 * The page every public path shows during the short update pause
 * (ADR 018): 503 with Retry-After. Its script sends the tick, which runs
 * the next update step (ADR 033), and reloads the page once the pause
 * should be over. Its style sheets do not need the paused parts: the
 * colour theme is served during the pause (ADR 041), the other is static.
 */
final readonly class UpdateNoticePage
{
    public function render(int $retryAfterSeconds): Response
    {
        $seconds = max(1, $retryAfterSeconds);
        $milliseconds = $seconds * 1000;

        return Response::html(<<<HTML
            <!doctype html>
            <html lang="en">
              <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <meta name="robots" content="noindex">
                <link rel="stylesheet" href="/content/appearance/theme.css">
                <link rel="stylesheet" href="/app/public-site.css">
                <title>Updating</title>
              </head>
              <body>
                <main>
                  <h1>This site is being updated</h1>
                  <p>It will be back in a few seconds.</p>
                </main>
                <script>
                  fetch('/api/v1/system.tick', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}', keepalive: true}).catch(() => {});
                  setTimeout(() => location.reload(), {$milliseconds});
                </script>
              </body>
            </html>

            HTML, 503)->withHeader('Retry-After', (string) $seconds);
    }
}
