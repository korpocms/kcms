<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

/**
 * What the front controllers in public/ and the cron script call
 * (ADR 026). Front controllers are copied into the web root before an
 * update switches the code, so this contract stays stable across
 * releases.
 */
interface Entry
{
    /**
     * Handles a request below /api/.
     */
    public function handleApi(): void;

    /**
     * Handles a request for a public page.
     */
    public function handlePublicPage(): void;

    /**
     * Handles a request for a calendar feed below /feeds/ (ADR 038).
     */
    public function handleFeed(): void;

    /**
     * Handles a request of a contacts or calendar app below /dav/
     * (ADR 046).
     */
    public function handleDav(): void;

    /**
     * Handles a request for delivered content below /content/ (ADR 041).
     */
    public function handleContent(): void;

    /**
     * Runs due scheduled work for the cron script (ADR 033).
     *
     * @return int the exit code: 0, or 1 if the run failed
     */
    public function runCron(): int;
}
