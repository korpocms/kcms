<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\ClaimUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\FindUpdateFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateStore;
use Psr\Log\LoggerInterface;

/**
 * The second stage of the health check (ADR 017): the first request on the
 * new code runs the smoke test while the site is still paused. A pass
 * completes the update; a problem rolls it back. So does a bug that
 * unwinds through the smoke test, before it ends the request, and a fatal
 * error, which a shutdown handler catches.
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
        private LoggerInterface $logger,
    ) {}

    /**
     * @param string              $updateId  the update the pause names
     * @param \Closure(): ?string $smokeTest the problem that the new code has, as the text administrators read, or null if it is healthy
     *
     * @return bool whether the pause has ended with the new code active
     */
    public function settle(string $updateId, \Closure $smokeTest): bool
    {
        $update = $this->updates->find($updateId);
        if (FindUpdateFailure::NotFound === $update) {
            // The pause outlived its update.
            return $this->unpause($updateId);
        }
        if ($update instanceof FindUpdateFailure) {
            // The pause stays; the update run rolls the update back after its timeout.
            $this->logger->error('Update not settled', ['update' => $updateId, 'failure' => $update]);

            return false;
        }
        if (!$update->status->isOpen()) {
            // The pause outlived its update, for example after a crash during cleanup.
            return $this->unpause($updateId);
        }
        $claimed = $this->updates->claim($update->id, UpdateStatus::Verifying, UpdateStatus::Settling, $this->clock->now());
        if ($claimed instanceof ClaimUpdateFailure) {
            $this->logger->error('Update not settled', ['update' => $updateId, 'failure' => $claimed]);

            return false;
        }
        if (!$claimed) {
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

        $tested = false;

        try {
            $problem = $smokeTest();
            $tested = true;
        } finally {
            if (!$tested) {
                // A bug unwinds through the smoke test.
                $this->recovery->fail($update, 'The health check broke off with an unexpected error.');
                $settlement['settled'] = true;
            }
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

    private function unpause(string $updateId): bool
    {
        $failure = $this->installation->unpause();
        if (null !== $failure) {
            $this->logger->critical('Update pause not ended', ['update' => $updateId, 'failure' => $failure]);

            return false;
        }

        return true;
    }
}
