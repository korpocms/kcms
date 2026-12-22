<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * Delivers the content of one owner below /content/<prefix>/ (ADR 041),
 * such as the files of the Dateiablage. A feature implements it in its
 * Presentation/Content entry (ADR 026) and reaches its domain only
 * through its facade, which checks the permissions. It lives in core so
 * that features can implement it without depending on app.
 *
 * Only GET and HEAD reach an entry, with the request's principal already
 * authenticated; nothing under /content/ changes state.
 */
interface ContentEntry
{
    /**
     * The first path segment the entry answers below /content/, such as
     * "files": lower-case letters, digits, and inner hyphens. Each prefix
     * belongs to exactly one entry.
     */
    public function prefix(): string;

    /**
     * The response to a request below /content/<prefix>/.
     *
     * @param string $rest the path after "/content/<prefix>/", never empty, as the client sent it: still
     *                     percent-encoded, so an encoded "/" (%2F) stays apart from the separators. It has no
     *                     "." or ".." segment. The entry decodes each segment itself and never uses the rest
     *                     as a filesystem path.
     */
    public function respond(string $rest, Request $request): Response;
}
