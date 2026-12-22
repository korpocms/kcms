<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * Why the mail server did not take a batch: the step that failed and the
 * server's reply code, if it sent one. Part of a result, not a failure of
 * the call: the batches before it were sent.
 */
final readonly class CircularDeliveryProblem
{
    public function __construct(
        public CircularDeliveryStep $step,
        public ?int $smtpCode,
    ) {}
}
