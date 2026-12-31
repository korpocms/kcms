<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\TakeSlotFailure;
use Kcms\Core\Http\PublicApi\TransferSlot;
use Kcms\Core\Http\PublicApi\TransferSlots;
use Psr\Log\LoggerInterface;

/**
 * Keeps large downloads from occupying every PHP worker of the host
 * (ADR 041). A response that sends more than 1 MiB of a file needs a
 * transfer slot, which it holds until release(). Everything else passes:
 * it is sent quickly, or has no body, as a 304 or the answer to a HEAD.
 *
 * One object serves one request.
 */
final class TransferLimit
{
    /** The largest file body that needs no slot. */
    public const int FREE_BYTES = 1_048_576;

    private ?TransferSlot $slot = null;

    /**
     * @param \Closure(): TransferSlots $slots built only for a response that needs a slot
     */
    public function __construct(
        private readonly \Closure $slots,
        private readonly LoggerInterface $logger,
    ) {}

    /**
     * The response if it may be sent now, otherwise the one of $whenFull.
     * If the host cannot lock files, there is no limit.
     *
     * @param \Closure(): Response $whenFull
     */
    public function admit(Request $request, Response $response, \Closure $whenFull): Response
    {
        if ('GET' !== $request->method || null === $response->file || $response->file->length <= self::FREE_BYTES) {
            return $response;
        }
        $slot = ($this->slots)()->take();
        if ($slot instanceof TakeSlotFailure) {
            return match ($slot) {
                TakeSlotFailure::AllTaken => $whenFull(),
                TakeSlotFailure::Unavailable => $this->unlimited($response, $slot),
            };
        }
        $this->slot = $slot;

        return $response;
    }

    /**
     * Frees the slot, if the response needed one. Called as soon as the
     * response has been sent.
     */
    public function release(): void
    {
        $this->slot?->release();
        $this->slot = null;
    }

    private function unlimited(Response $response, TakeSlotFailure $failure): Response
    {
        $this->logger->warning('Large downloads not limited', ['failure' => $failure]);

        return $response;
    }
}
