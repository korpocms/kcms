<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * The steps of an update run, in order (ADR 017, ADR 018). The steps up to
 * Place run while the site works normally; Pause starts the short pause,
 * which ends after the health check or the rollback.
 */
enum UpdateStep: string
{
    /** Download the archive into tmp/ and check its size and SHA-256 digest. */
    case Download = 'download';

    /** Extract the archive safely and match its manifest against the index entry. */
    case Extract = 'extract';

    /** Check the requirements and compile every PHP file without running it. */
    case Check = 'check';

    /** Move the staged files to their versioned directory, still inactive. */
    case Place = 'place';

    /** Start the pause: requests answer 503 from here on. */
    case Pause = 'pause';

    /** Take the snapshot of the affected tables. */
    case Snapshot = 'snapshot';

    /** Run the migrations of the new version. */
    case Migrate = 'migrate';

    /** Switch to the new code. */
    case Activate = 'activate';

    /** Wait for the health check of the first request on the new code. */
    case Verify = 'verify';

    /** Nothing is left to do. */
    case Done = 'done';

    /**
     * Whether the installation is paused while the update is at this step.
     */
    public function isPaused(): bool
    {
        return in_array($this, [self::Snapshot, self::Migrate, self::Activate, self::Verify], true);
    }
}
