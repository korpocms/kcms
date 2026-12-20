<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\Testing;

/**
 * One error PHPStan reported for the fixture source tree. The file is
 * relative to the fixture source root.
 */
final readonly class FixtureViolation
{
    public function __construct(
        public string $identifier,
        public string $file,
        public int $line,
        public string $message,
        public string $tip,
    ) {}

    /**
     * Whether a rule reported this error. PHPStan identifiers of rules
     * have the rule name, with a lowercase first letter, as their second
     * segment, such as "phpat.unitsDependOnlyOnAllowedUnits.Members.dataAccess".
     */
    public function isReportedBy(string $ruleName): bool
    {
        return lcfirst($ruleName) === (explode('.', $this->identifier)[1] ?? null);
    }

    /**
     * The class a dependency rule reports, or null for other errors.
     */
    public function dependsOn(): ?string
    {
        return 1 === preg_match('/ should not depend on (\S+)$/', $this->message, $match) ? $match[1] : null;
    }

    public function describe(): string
    {
        return sprintf('%s:%d [%s] %s', $this->file, $this->line, $this->identifier, $this->message);
    }
}
