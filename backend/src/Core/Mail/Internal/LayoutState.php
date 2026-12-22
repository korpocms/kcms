<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * The state of layout.latte, which wraps every mail (ADR 031): the
 * rendered body, then a footer with the sender's name and why the
 * recipient receives the mail.
 */
final readonly class LayoutState
{
    public string $body;

    /**
     * @param string $senderName the association's name, or KCMS while none is set
     */
    public function __construct(
        string $body,
        public string $senderName,
        public string $reason,
    ) {
        $this->body = rtrim($body);
    }
}
