<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

/**
 * One violation a MessageRule found: the error text PHPStan prints, and
 * optional facts about this violation that the formatted rule message
 * includes. A rule that reports for other files than the node's, such as
 * a rule over collected data, names the file and line.
 */
final readonly class Violation
{
    public function __construct(
        public string $text,
        public string $facts = '',
        public ?string $file = null,
        public ?int $line = null,
    ) {
        if ('' === trim($text)) {
            throw new \InvalidArgumentException('Violation text must not be empty.');
        }
    }
}
