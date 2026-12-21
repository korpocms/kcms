<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Security;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * Scans the text of the application's source files, so identifiers,
 * comments, strings, and specs count alike. The design system is left out:
 * there a role is a styling variant (ADR 034).
 *
 * @internal
 *
 * @coversNothing
 */
final class NothingIsCalledARole extends ArchitectureTestCase
{
    private const array ROOTS = ['backend/src', 'public', 'frontend/src'];

    private const string DESIGN_SYSTEM = 'frontend/src/design-system';

    private const array SKIPPED = ['public/app'];

    private const array EXTENSIONS = ['php', 'latte', 'yaml', 'yml', 'json', 'ts', 'tsx', 'html', 'htaccess'];

    public function matrixId(): string
    {
        return 'ARCH-30';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Application code in backend/src, public, and frontend/src outside the design system never speaks of roles: no "role" or "roles" and no German "Rolle" in identifiers, comments, strings, or API specs. Three other meanings stay allowed: Testing Library queries such as getByRole, the role types of the design system such as BadgeToneRole, and the role directories of packages (ADR 014).',
            why: 'KCMS has no roles (ADR 027). Permissions come from administrators, always granted permissions, and groups such as a status or a position. The word role was removed once; if it comes back, readers and users expect a role administration that does not exist.',
            howToFix: 'Name what grants the permission: an administrator, a group, a status, or a position. A German text that needs the idiom "keine Rolle spielen" may keep it.',
            bad: <<<'TS'
                /** The first user, who gets the Administrator role. */
                TS,
            good: <<<'TS'
                /** The first user, who becomes an administrator. */
                TS,
        );
    }

    public function testNoSourceFileSpeaksOfRoles(): void
    {
        $roots = array_map(self::repositoryPath(...), self::ROOTS);
        $skipped = array_map(self::repositoryPath(...), [self::DESIGN_SYSTEM, ...self::SKIPPED]);

        $this->assertNoViolations(
            self::violations($roots, $skipped, self::designSystemRoleTypes(self::repositoryPath(self::DESIGN_SYSTEM)), self::repositoryPath('')),
            'Checked: '.implode(', ', self::ROOTS).' without '.implode(', ', [self::DESIGN_SYSTEM, ...self::SKIPPED]),
        );
    }

    public function testFixtureRolesAreReported(): void
    {
        $fixture = __DIR__.'/../../Fixtures/role-wording';
        $violations = self::violations([$fixture.'/src'], [], self::designSystemRoleTypes($fixture.'/design-system'), $fixture.'/');

        self::assertSame([
            'src/wording.ts:3: "roleId"',
            'src/wording.ts:5: "role"',
            'src/wording.ts:7: "Benutzerrollen"',
            'src/wording.ts:9: "Rolle"',
            'src/wording.ts:10: "UserRole"',
        ], $violations);
        $this->assertViolationsFound($violations);
    }

    /**
     * Every mention of a role in the files below the roots, as
     * "path:line: "word"", the path relative to the base.
     *
     * @param list<string> $roots
     * @param list<string> $skipped
     * @param list<string> $designSystemTypes
     *
     * @return list<string>
     */
    private static function violations(array $roots, array $skipped, array $designSystemTypes, string $base): array
    {
        $violations = [];
        foreach ($roots as $root) {
            foreach (self::files($root, $skipped) as $file) {
                foreach (self::mentions((string) file_get_contents($file), $designSystemTypes) as [$line, $word]) {
                    $violations[] = sprintf('%s:%d: "%s"', substr($file, strlen($base)), $line, $word);
                }
            }
        }
        sort($violations, SORT_NATURAL);

        return $violations;
    }

    /**
     * @param list<string> $designSystemTypes
     *
     * @return list<array{int, string}>
     */
    private static function mentions(string $text, array $designSystemTypes): array
    {
        // Import paths into the design system name its roles/ folders.
        $text = (string) preg_replace_callback('#[\w./@-]*design-system/[\w./-]*#', static fn (array $match): string => str_repeat(' ', strlen($match[0])), $text);
        preg_match_all('/\p{L}+/u', $text, $matches, PREG_OFFSET_CAPTURE);

        $tokens = [];
        foreach ($matches[0] as [$word, $offset]) {
            $parts = preg_split('/(?<=\p{Ll})(?=\p{Lu})/u', $word) ?: [$word];
            foreach ($parts as $part) {
                $tokens[] = ['part' => $part, 'word' => $word, 'offset' => $offset];
            }
        }

        $mentions = [];
        foreach ($tokens as $index => $token) {
            $previous = $tokens[$index - 1]['part'] ?? '';
            $next = $tokens[$index + 1]['part'] ?? '';
            if (!self::isMention($token['part'], $token['word'], $previous, $next, $designSystemTypes)) {
                continue;
            }
            $mentions[] = [substr_count($text, "\n", 0, $token['offset']) + 1, $token['word']];
        }

        return $mentions;
    }

    /**
     * @param list<string> $designSystemTypes
     */
    private static function isMention(string $part, string $word, string $previous, string $next, array $designSystemTypes): bool
    {
        if (1 === preg_match('/^roles?$/i', $part)) {
            return 0 !== strcasecmp($previous, 'by')
                && 1 !== preg_match('/^director(y|ies)$/i', $next)
                && !in_array($word, $designSystemTypes, true);
        }

        // "rolled", "scroller", and "Kontrolle" are other words.
        return 1 === preg_match('/rolle(?![dr])/iu', $part)
            && 1 !== preg_match('/ntroll/iu', $part)
            && 0 !== strcasecmp($previous, 'keine');
    }

    /**
     * The type names that the design system declares in its roles/ folders.
     *
     * @return list<string>
     */
    private static function designSystemRoleTypes(string $designSystem): array
    {
        $types = [];
        foreach (self::files($designSystem, []) as $file) {
            if (str_contains($file, '/roles/')) {
                preg_match_all('/export\s+type\s+(\w+)/', (string) file_get_contents($file), $matches);
                array_push($types, ...$matches[1]);
            }
        }

        return $types;
    }

    /**
     * @param list<string> $skipped
     *
     * @return list<string>
     */
    private static function files(string $root, array $skipped): array
    {
        if (!is_dir($root)) {
            return [];
        }
        $files = [];
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
        foreach ($iterator as $file) {
            \assert($file instanceof \SplFileInfo);
            $path = $file->getPathname();
            $extension = '' === $file->getExtension() ? ltrim($file->getFilename(), '.') : $file->getExtension();
            if (!$file->isFile() || !in_array($extension, self::EXTENSIONS, true)) {
                continue;
            }
            foreach ($skipped as $prefix) {
                if (str_starts_with($path, $prefix.'/')) {
                    continue 2;
                }
            }
            $files[] = $path;
        }

        return $files;
    }
}
