<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Tooling;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\Runtime\PhpProcess;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ReleasePackagesExcludeTools extends ArchitectureTestCase
{
    private const string PACKAGE_SCRIPT = 'tools/release/package.sh';

    private const string CHECK_SCRIPT = 'tools/release/bin/check-contents.php';

    public function matrixId(): string
    {
        return 'ARCH-14';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'A release package never contains tools/. tools/release/package.sh copies only runtime files into the package and refuses staged contents that include tools/.',
            why: 'tools/ holds publisher tooling that builds, indexes, and signs packages. It runs only on the publisher\'s machine or in CI; shipped to an installation it would be dead code at best and an exposed signing or packaging script at worst.',
            howToFix: 'Copy only runtime directories such as backend/src, backend/vendor, and public into the stage in tools/release/package.sh, and keep the call to tools/release/bin/check-contents.php before the archive is written. Code that the application needs at runtime belongs in backend/src or packages/, not in tools/.',
            bad: <<<'SH'
                cp -R tools "$stage/"
                SH,
            good: <<<'SH'
                cp -R backend/src "$stage/backend/"
                cp -R public "$stage/"
                php tools/release/bin/check-contents.php "$stage"
                SH,
        );
    }

    public function testPackageScriptStagesNoTools(): void
    {
        $script = (string) file_get_contents(self::repositoryPath(self::PACKAGE_SCRIPT));
        $sources = self::stagedSources($script);
        self::assertNotEmpty($sources, sprintf('No copy into the stage found in %s.', self::PACKAGE_SCRIPT));

        $violations = array_values(array_map(
            static fn (string $source): string => sprintf('%s copies %s into the package', self::PACKAGE_SCRIPT, $source),
            array_filter($sources, static fn (string $source): bool => 1 === preg_match('#^(\./)?tools(/|$)#', $source)),
        ));
        if (!str_contains($script, 'php '.self::CHECK_SCRIPT.' "$stage"')) {
            $violations[] = sprintf('%s does not run %s on the stage', self::PACKAGE_SCRIPT, self::CHECK_SCRIPT);
        }

        $this->assertNoViolations($violations, 'Staged sources: '.implode(', ', $sources));
    }

    public function testCheckRefusesFixtureWithTools(): void
    {
        $this->assertViolationsFound(self::refusals(__DIR__.'/../../Fixtures/release-packages/with-tools'));
    }

    /**
     * The sources of every "cp ... "$stage/..."" command in the script.
     *
     * @return list<string>
     */
    private static function stagedSources(string $script): array
    {
        preg_match_all('/^\s*cp\s+(?:-\S+\s+)*(\S+)\s+"\$stage\b/m', $script, $matches);

        return $matches[1];
    }

    /**
     * Runs the check on a staged directory and returns its error lines if it
     * refuses the contents.
     *
     * @return list<string>
     */
    private static function refusals(string $stagedDirectory): array
    {
        $process = PhpProcess::run(self::repositoryPath(self::CHECK_SCRIPT), [$stagedDirectory]);
        if (0 === $process->exitCode) {
            return [];
        }
        $lines = array_filter(array_map(trim(...), explode("\n", $process->errors)), static fn (string $line): bool => '' !== $line);

        return [] === $lines ? [sprintf('check exited with %d', $process->exitCode)] : array_values($lines);
    }
}
