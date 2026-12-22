<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * A header of the settings was refused.
 */
final readonly class MailHeaderRefused implements ParseMailSettingsFailure
{
    /**
     * @param int $index the position of the refused header in the list
     */
    public function __construct(
        public int $index,
        public MailHeaderProblem $problem,
    ) {}
}
