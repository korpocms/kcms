<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Http\PublicApi\Response;

/**
 * The page for every public path before the setup is finished, and for
 * "/" until a homepage is published (ADR 021). Its title is the
 * association's name, or the product name while none is set. It is styled
 * with the design tokens and the colour theme of the installation
 * (ADR 034).
 */
final readonly class PublicPlaceholderPage
{
    public function render(?string $associationName): Response
    {
        $title = htmlspecialchars($associationName ?? 'KC Management System', ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return Response::html(<<<HTML
            <!doctype html>
            <html lang="en">
              <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <link rel="icon" href="/content/association/favicon">
                <link rel="stylesheet" href="/content/appearance/theme.css">
                <link rel="stylesheet" href="/app/public-site.css">
                <title>{$title}</title>
              </head>
              <body>
                <main>
                  <h1>Public site</h1>
                  <p>This is the public website entry point. The logged-in application is available at <a href="/app/">/app/</a>.</p>
                </main>
              </body>
            </html>

            HTML);
    }
}
