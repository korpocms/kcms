<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * The setup code of ADR 025 in its normalized form: upper-case letters
 * and digits in groups of four, separated by dashes.
 */
final readonly class SetupCode
{
    public const string PATTERN = '/^[A-Z0-9]{4}(?:-[A-Z0-9]{4})+$/';

    public function __construct(#[\SensitiveParameter] public string $value)
    {
        if (1 !== preg_match(self::PATTERN, $value)) {
            throw new \InvalidArgumentException('A setup code consists of dash-separated groups of four upper-case letters and digits.');
        }
    }

    /**
     * Identifies the code in the claim without storing the code itself,
     * so a claim ends when the code file is replaced.
     */
    public function fingerprint(): string
    {
        return hash('sha256', 'kcms-setup-code:'.$this->value);
    }
}
