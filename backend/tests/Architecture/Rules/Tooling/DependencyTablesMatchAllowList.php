<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Tooling;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\TableRenderer;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class DependencyTablesMatchAllowList extends ArchitectureTestCase
{
    public function matrixId(): string
    {
        return 'ARCH-15';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'The dependency tables in ADR 026 are generated from dependencies.json and match it exactly.',
            why: 'Readers learn the allowed dependencies from the tables, but only dependencies.json is enforced. Tables edited by hand drift from the JSON file and teach rules that the checks do not apply.',
            howToFix: 'Change docs/architecture/dependencies.json, never the tables, then regenerate the block between the generated:dependency-tables markers from the repository root with: '.TableRenderer::COMMAND,
            bad: <<<'MD'
                | `Logging` | cross-cutting | | `Clock` |
                (edited by hand; dependencies.json also lists Configuration)
                MD,
            good: <<<'MD'
                | `Logging` | cross-cutting | | `Clock`, `Configuration` |
                (written by tools/architecture/bin/render-tables.php)
                MD,
        );
    }

    public function testAdrTablesMatchAllowList(): void
    {
        $this->assertNoViolations(
            self::differences(TableRenderer::ADR, self::repositoryPath(TableRenderer::ADR)),
            'Checked: '.TableRenderer::ADR.' against '.TableRenderer::ALLOW_LIST,
        );
    }

    public function testFixtureWithStaleTablesIsReported(): void
    {
        $this->assertViolationsFound(self::differences('stale.md', __DIR__.'/../../Fixtures/dependency-tables/stale.md'));
    }

    /**
     * @return list<string>
     */
    private static function differences(string $displayPath, string $path): array
    {
        $current = TableRenderer::block()->contentOf((string) file_get_contents($path));
        if (null === $current) {
            return [sprintf('%s lacks the markers %s and %s', $displayPath, TableRenderer::block()->startMarker(), TableRenderer::block()->endMarker())];
        }
        $expected = trim(TableRenderer::render(AllowList::fromFile(self::repositoryPath(TableRenderer::ALLOW_LIST))), "\n");
        if ($current === $expected) {
            return [];
        }

        $currentLines = explode("\n", $current);
        $expectedLines = explode("\n", $expected);
        foreach ($expectedLines as $index => $line) {
            if (($currentLines[$index] ?? null) !== $line) {
                return [sprintf(
                    '%s: generated block line %d is "%s", expected "%s"',
                    $displayPath,
                    $index + 1,
                    $currentLines[$index] ?? '(missing)',
                    $line,
                )];
            }
        }

        return [sprintf('%s: generated block has extra lines from line %d', $displayPath, count($expectedLines) + 1)];
    }
}
