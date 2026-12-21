<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;

/**
 * The second stage of the health check (ADR 017): the first request on the
 * new code runs the smoke test while the site is still paused. A pass
 * completes the update; a problem, an exception, or a fatal error, which
 * a shutdown handler catches, rolls it back.
 *
 * Only one request settles an update: it claims the update first, and
 * concurrent requests keep answering with the pause.
 */
final readonly class UpdateVerification
{
    public function __construct(
        private UpdateStore $updates,
        private ActiveInstallation $installation,
        private UpdateRecovery $recovery,
        private Clock $clock,
    ) {}

    /**
     * @param string              $updateId  the update the pause names
     * @param \Closure(): ?string $smokeTest the problem that the new code has, or null if it is healthy
     *
     * @return bool whether the pause has ended with the new code active
     */
    public function settle(string $updateId, \Closure $smokeTest): bool
    {
        $update = $this->updates->find($updateId);
        if (null === $update || !$update->status->isOpen()) {
            // The pause outlived its update, for example after a crash during cleanup.
            $this->installation->unpause();

            return true;
        }
        if (!$this->updates->claim($update->id, UpdateStatus::Verifying, UpdateStatus::Settling, $this->clock->now())) {
            return false;
        }

        // A fatal error ends the request without unwinding; the shutdown
        // handler then rolls the update back.
        $settlement = new \ArrayObject(['settled' => false]);
        register_shutdown_function(function () use ($settlement, $update): void {
            if (true === $settlement['settled']) {
                return;
            }
            $error = error_get_last();
            $this->recovery->fail($update, 'The health check ended with a fatal error: '.($error['message'] ?? 'unknown'));
        });

        try {
            $problem = $smokeTest();
        } catch (\Throwable $error) {
            $problem = sprintf('The health check failed with %s: %s', $error::class, $error->getMessage());
        }

        if (null === $problem) {
            $this->recovery->complete($update);
            $settlement['settled'] = true;

            return true;
        }
        $this->recovery->fail($update, $problem);
        $settlement['settled'] = true;

        return false;
    }
}
