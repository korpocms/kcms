<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

/**
 * One violation a MessageRule found: the error text PHPStan prints, and
 * optional facts about this violation that the formatted rule message
 * includes.
 */
final readonly class Violation
{
    public function __construct(
        public string $text,
        public string $facts = '',
    ) {
        if ('' === trim($text)) {
            throw new \InvalidArgumentException('Violation text must not be empty.');
        }
    }
}
