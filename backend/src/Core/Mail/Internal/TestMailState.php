<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * The state of test-mail.latte, the mail that checks the mail settings.
 */
final readonly class TestMailState
{
    /**
     * @param string $senderName the association's name, or KCMS while none is set
     */
    public function __construct(
        public string $senderName,
    ) {}
}
