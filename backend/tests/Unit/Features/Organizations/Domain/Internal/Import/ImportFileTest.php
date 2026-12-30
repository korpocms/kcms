<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Organizations\Domain\Internal\Import;

use Kcms\Features\Organizations\Domain\Internal\Import\ImportFile;
use Kcms\Features\Organizations\Domain\Internal\Import\ParseImportFileFailure;
use Kcms\Features\Organizations\Domain\Model\FoundingDate;
use Kcms\Features\Organizations\Domain\Model\ImportFileFlaw;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Reading files to import (PRD 015): the examples of the JSON Schema of
 * the format are read, and files that break it name where and why.
 *
 * @internal
 *
 * @coversNothing
 */
final class ImportFileTest extends TestCase
{
    private const int CURRENT_YEAR = 2026;

    private const string SCHEMA = __DIR__.'/../../../../../../../src/Features/Organizations/Domain/Internal/Import/organizations-import.v1.schema.json';

    /**
     * @param array<mixed> $example
     */
    #[DataProvider('examples')]
    public function testTheExamplesOfTheSchemaAreRead(array $example): void
    {
        $file = ImportFile::parse(json_encode($example, JSON_THROW_ON_ERROR), self::CURRENT_YEAR);

        self::assertInstanceOf(ImportFile::class, $file);
        self::assertSame($example['source'] ?? null, $file->source);
        self::assertCount(count(is_array($example['organizations'] ?? null) ? $example['organizations'] : []), $file->entries);
    }

    /**
     * @return iterable<int, array{array<mixed>}>
     */
    public static function examples(): iterable
    {
        $schema = json_decode((string) file_get_contents(self::SCHEMA), true, flags: JSON_THROW_ON_ERROR);
        self::assertIsArray($schema);
        self::assertIsArray($schema['examples'] ?? null);
        foreach ($schema['examples'] as $index => $example) {
            self::assertIsArray($example);

            yield $index => [$example];
        }
    }

    public function testAnEntryIsReadWithEveryField(): void
    {
        $file = ImportFile::parse(json_encode(iterator_to_array(self::examples())[0][0], JSON_THROW_ON_ERROR), self::CURRENT_YEAR);
        self::assertInstanceOf(ImportFile::class, $file);
        [$askania, $burgundia, $altBonn] = $file->entries;

        self::assertSame('KStV Askania-Burgundia', $askania->title());
        self::assertSame('c/o Askanenhaus', $askania->addressExtra);
        self::assertSame('53113', $askania->postalCode);
        self::assertEquals(new FoundingDate(1853, 12, 6), $askania->founded);
        self::assertSame("Grün und Schwarz,\nso stehen wir.", $askania->colourVerse);
        self::assertSame(OrganizationStatus::Active, $askania->status);
        self::assertSame(['Grün', 'Schwarz'], $askania->colours?->stripes);
        self::assertSame('Weiß', $askania->colours->ground);
        self::assertSame('askania-burgundia', $burgundia->mother);
        self::assertNull($burgundia->status, 'A status the file leaves out is none.');
        self::assertEquals(new FoundingDate(1890, null, null), $burgundia->founded);
        self::assertSame('silbern', $burgundia->colours?->percussionBottom, 'The Perkussion at the bottom is like the one at the top.');
        self::assertSame(OrganizationStatus::Merged, $altBonn->status);
        self::assertSame('askania-burgundia', $altBonn->mergedInto);
    }

    public function testTextsAreTrimmedAndEmptyOnesAreNone(): void
    {
        $file = ImportFile::parse(self::file([self::entry(['name' => '  Zollern ', 'phone' => '   ', 'motto' => '', 'address' => ['street' => null]])]), self::CURRENT_YEAR);

        self::assertInstanceOf(ImportFile::class, $file);
        self::assertSame('Zollern', $file->entries[0]->name);
        self::assertNull($file->entries[0]->phone);
        self::assertNull($file->entries[0]->motto);
        self::assertNull($file->entries[0]->street);
    }

    public function testAByteOrderMarkIsNoProblem(): void
    {
        self::assertInstanceOf(ImportFile::class, ImportFile::parse("\u{FEFF}".self::file([self::entry([])]), self::CURRENT_YEAR));
    }

    #[DataProvider('brokenFiles')]
    public function testABrokenFileNamesWhereAndWhy(string $bytes, string $path, ImportFileFlaw $flaw): void
    {
        $failure = ImportFile::parse($bytes, self::CURRENT_YEAR);

        self::assertInstanceOf(ParseImportFileFailure::class, $failure);
        self::assertSame([$path, $flaw], [$failure->path(), $failure->flaw]);
    }

    /**
     * @return iterable<string, array{string, string, ImportFileFlaw}>
     */
    public static function brokenFiles(): iterable
    {
        yield 'no JSON' => ['{"format": ', '', ImportFileFlaw::NotJson];

        yield 'empty' => ['', '', ImportFileFlaw::NotJson];

        yield 'a list at the top' => ['[]', '', ImportFileFlaw::WrongType];

        yield 'another format' => [self::top(['format' => 'kcms.members']), 'format', ImportFileFlaw::UnknownFormat];

        yield 'no format' => [self::top(['format' => null]), 'format', ImportFileFlaw::MissingField];

        yield 'a later version' => [self::top(['version' => 2]), 'version', ImportFileFlaw::UnsupportedVersion];

        yield 'the version as text' => [self::top(['version' => '1']), 'version', ImportFileFlaw::WrongType];

        yield 'an empty source' => [self::top(['source' => ' ']), 'source', ImportFileFlaw::MissingField];

        yield 'no organizations' => [self::top(['organizations' => null]), 'organizations', ImportFileFlaw::MissingField];

        yield 'organizations as an object' => [self::top(['organizations' => ['a' => 1]]), 'organizations', ImportFileFlaw::WrongType];

        yield 'an entry that is no object' => [self::file([self::entry([]), 'zollern']), 'organizations[1]', ImportFileFlaw::WrongType];

        yield 'no key' => [self::file([self::entry(['key' => null])]), 'organizations[0].key', ImportFileFlaw::MissingField];

        yield 'no city' => [self::file([self::entry([]), self::entry(['key' => 'b', 'city' => ''])]), 'organizations[1].city', ImportFileFlaw::MissingField];

        yield 'a name as a number' => [self::file([self::entry(['name' => 42])]), 'organizations[0].name', ImportFileFlaw::WrongType];

        yield 'a name too long' => [self::file([self::entry(['name' => str_repeat('a', 151)])]), 'organizations[0].name', ImportFileFlaw::InvalidValue];

        yield 'a postal code too long' => [self::file([self::entry(['address' => ['postalCode' => '12345678901']])]), 'organizations[0].address.postalCode', ImportFileFlaw::InvalidValue];

        yield 'an address as text' => [self::file([self::entry(['address' => 'Bonn'])]), 'organizations[0].address', ImportFileFlaw::WrongType];

        yield 'a key twice, in another case' => [self::file([self::entry(['key' => 'zollern']), self::entry(['key' => 'Zollern'])]), 'organizations[1].key', ImportFileFlaw::DuplicateKey];

        yield 'a founding date that does not exist' => [self::file([self::entry(['founded' => '1853-02-30'])]), 'organizations[0].founded', ImportFileFlaw::InvalidValue];

        yield 'a founding date in another form' => [self::file([self::entry(['founded' => '6.12.1853'])]), 'organizations[0].founded', ImportFileFlaw::InvalidValue];

        yield 'a founding year to come' => [self::file([self::entry(['founded' => '2030'])]), 'organizations[0].founded', ImportFileFlaw::InvalidValue];

        yield 'an unknown status' => [self::file([self::entry(['status' => 'closed'])]), 'organizations[0].status', ImportFileFlaw::InvalidValue];

        yield 'merged into without the status merged' => [self::file([self::entry(['mergedInto' => 'b']), self::entry(['key' => 'b'])]), 'organizations[0].mergedInto', ImportFileFlaw::InvalidValue];

        yield 'merged into itself' => [self::file([self::entry(['status' => 'merged', 'mergedInto' => 'A'])]), 'organizations[0].mergedInto', ImportFileFlaw::InvalidValue];

        yield 'its own mother' => [self::file([self::entry(['mother' => 'a'])]), 'organizations[0].mother', ImportFileFlaw::InvalidValue];

        yield 'a mother of its mother' => [self::file([self::entry(['mother' => 'b']), self::entry(['key' => 'b', 'mother' => 'a'])]), 'organizations[0].mother', ImportFileFlaw::InvalidValue];

        yield 'one stripe' => [self::file([self::entry(['colours' => ['stripes' => ['Grün']]])]), 'organizations[0].colours.stripes', ImportFileFlaw::InvalidValue];

        yield 'five stripes' => [self::file([self::entry(['colours' => ['stripes' => ['Grün', 'Weiß', 'Rot', 'Gold', 'Blau']]])]), 'organizations[0].colours.stripes', ImportFileFlaw::InvalidValue];

        yield 'colours without stripes' => [self::file([self::entry(['colours' => ['ground' => 'Weiß']])]), 'organizations[0].colours.stripes', ImportFileFlaw::MissingField];

        yield 'an empty stripe' => [self::file([self::entry(['colours' => ['stripes' => ['Grün', '']]])]), 'organizations[0].colours.stripes[1]', ImportFileFlaw::MissingField];

        yield 'a stripe as a number' => [self::file([self::entry(['colours' => ['stripes' => ['Grün', 3]]])]), 'organizations[0].colours.stripes[1]', ImportFileFlaw::WrongType];

        yield 'a Perkussion only at the bottom' => [self::file([self::entry(['colours' => ['stripes' => ['Grün', 'Weiß'], 'percussion' => ['bottom' => 'Gold']]])]), 'organizations[0].colours.percussion.top', ImportFileFlaw::MissingField];
    }

    /**
     * A file with the entries.
     *
     * @param list<mixed> $entries
     */
    private static function file(array $entries): string
    {
        return self::top(['organizations' => $entries]);
    }

    /**
     * A file with one entry, with the top-level fields replaced.
     *
     * @param array<string, mixed> $fields
     */
    private static function top(array $fields): string
    {
        return json_encode($fields + ['format' => 'kcms.organizations', 'version' => 1, 'source' => 'test', 'organizations' => [self::entry([])]], JSON_THROW_ON_ERROR);
    }

    /**
     * An entry with the key a, the name Zollern, and the city Tübingen,
     * with the fields replaced.
     *
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private static function entry(array $fields): array
    {
        return $fields + ['key' => 'a', 'name' => 'Zollern', 'city' => 'Tübingen'];
    }
}
