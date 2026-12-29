<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * The answer for an address without a visible page (ADR 021).
 */
final readonly class NotFoundState
{
    /**
     * @param null|string $loginHref the login that returns here, null for a visitor who is logged in
     */
    public function __construct(public ?string $loginHref) {}
}
