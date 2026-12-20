<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\Testing;

use Kcms\Tools\Architecture\ArchitectureRule;
use PHPUnit\Framework\TestCase;

/**
 * Base class of every architecture rule. Rules report only through the
 * helpers below, so a failure always prints the rule's full message.
 */
abstract class ArchitectureTestCase extends TestCase implements ArchitectureRule
{
    /**
     * Fails with the rule's message and the violations if there are any.
     *
     * @param list<string> $violations
     */
    final protected function assertNoViolations(array $violations, string $facts = ''): void
    {
        if ([] === $violations) {
            $this->addToAssertionCount(1);

            return;
        }

        self::fail($this->failureMessage($violations, $facts));
    }

    /**
     * Proves on a fixture that the rule detects violations and reports them
     * with its formatted message.
     *
     * @param list<string> $violations
     */
    final protected function assertViolationsFound(array $violations): void
    {
        self::assertNotEmpty($violations, sprintf('%s found no violation in its fixture.', $this->ruleName()));
        self::assertStringStartsWith(
            sprintf('[%s] %s: ', $this->matrixId(), $this->ruleName()),
            $this->failureMessage($violations),
        );
    }

    /**
     * Resolves a path relative to the repository root.
     */
    final protected static function repositoryPath(string $relativePath): string
    {
        return dirname(__DIR__, 4).'/'.$relativePath;
    }

    /**
     * @param list<string> $violations
     */
    private function failureMessage(array $violations, string $facts = ''): string
    {
        $list = 'Violations:'.implode('', array_map(static fn (string $violation): string => "\n- ".$violation, $violations));
        $details = '' === trim($facts) ? $list : trim($facts)."\n\n".$list;

        return $this->message()->format($this->ruleName(), $this->matrixId(), $details);
    }

    private function ruleName(): string
    {
        return new \ReflectionClass($this)->getShortName();
    }
}
