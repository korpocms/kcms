<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Http\PublicApi\Response;

/**
 * The page a browser gets instead of a large file while other downloads
 * hold every transfer slot (ADR 041): 503 with Retry-After. The app opens
 * files as ordinary links, so the page itself asks for the file again
 * after a few seconds, without a script. It is styled like the update
 * notice and stays readable without the style sheets.
 */
final readonly class DownloadsBusyPage
{
    private const int RETRY_AFTER_SECONDS = 5;

    public function render(): Response
    {
        $seconds = self::RETRY_AFTER_SECONDS;

        return Response::html(<<<HTML
            <!doctype html>
            <html lang="de">
              <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <meta name="robots" content="noindex">
                <meta http-equiv="refresh" content="{$seconds}">
                <link rel="stylesheet" href="/content/appearance/theme.css">
                <link rel="stylesheet" href="/app/public-site.css">
                <title>Einen Moment bitte</title>
              </head>
              <body>
                <main>
                  <h1>Einen Moment bitte</h1>
                  <p>Gerade werden schon mehrere große Dateien geladen. Diese Seite versucht es alle paar Sekunden von selbst erneut.</p>
                  <p>Sobald dein Download begonnen hat, kannst du sie schließen.</p>
                </main>
              </body>
            </html>

            HTML, 503)
            ->withHeader('Retry-After', (string) $seconds)
            ->withHeader('Cache-Control', 'no-store')
        ;
    }
}
