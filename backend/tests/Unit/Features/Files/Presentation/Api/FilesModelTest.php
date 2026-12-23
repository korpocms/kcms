<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Files\Presentation\Api;

use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Files\Domain\PublicApi\FileHit;
use Kcms\Features\Files\Domain\PublicApi\FilePage;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesModel;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * How v1/files.search answers carry the kind of match.
 *
 * @internal
 *
 * @coversNothing
 */
final class FilesModelTest extends TestCase
{
    #[DataProvider('kinds')]
    public function testAHitIsGuessedOnlyForAGuess(MatchKind $kind, bool $guessed): void
    {
        $hit = new FileHit(
            'f-1',
            'file',
            'Haushalt.pdf',
            'application/pdf',
            12,
            new \DateTimeImmutable('2026-12-01T10:00:00Z'),
            'Admin',
            null,
            [],
            new Score($kind, MatchKind::Guess === $kind ? 1 : 0),
            [[0, 8]],
        );

        $result = FilesModel::searchResult(new FilePage([$hit], 1));

        self::assertSame($guessed, $result->entries[0]->guessed);
    }

    /**
     * @return iterable<string, array{MatchKind, bool}>
     */
    public static function kinds(): iterable
    {
        yield 'a guess' => [MatchKind::Guess, true];

        yield 'an exact match' => [MatchKind::Exact, false];

        yield 'a word start' => [MatchKind::AllWordStarts, false];

        yield 'a match inside a word' => [MatchKind::AllContained, false];

        yield 'a match on the path' => [MatchKind::PathOnly, false];
    }
}
