<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * Where an update run stands (ADR 018).
 */
enum UpdateStatus: string
{
    /** Found by the update check, or failed; in automatic mode the update run starts it, after its retry time. */
    case Pending = 'pending';

    /** An administrator asked for it; the update run starts it at once in both modes, for one attempt. */
    case Requested = 'requested';

    /** The update run works through its steps. */
    case Running = 'running';

    /** The new code is active and waits for the health check of the first request on it (ADR 017). */
    case Verifying = 'verifying';

    /** A request or the update run has claimed the health check or its timeout. */
    case Settling = 'settling';

    /** The update is installed. */
    case Completed = 'completed';

    /** It failed as often as allowed; automatic retries stopped (ADR 018). */
    case Abandoned = 'abandoned';

    /** Another version of the package was selected before this update started; pending again if this one is selected again. */
    case Superseded = 'superseded';

    /**
     * Whether the update still needs the update run or a request.
     */
    public function isOpen(): bool
    {
        return in_array($this, [self::Pending, self::Requested, self::Running, self::Verifying, self::Settling], true);
    }
}
