<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Rendering\Fixtures;

final readonly class GreetingState
{
    public function __construct(
        public string $name,
        public ?string $note,
        private string $secret = 'never rendered',
    ) {}

    public function secret(): string
    {
        return $this->secret;
    }
}
