<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Organizations\Domain\Internal\Import;

use Kcms\Features\Organizations\Domain\Internal\Import\ImportFile;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportPlan;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportStepKind;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportUnresolved;
use Kcms\Features\Organizations\Domain\Internal\Slug;
use Kcms\Features\Organizations\Domain\Model\ColourChoice;
use Kcms\Features\Organizations\Domain\Model\ColourDraft;
use Kcms\Features\Organizations\Domain\Model\ContactDetails;
use Kcms\Features\Organizations\Domain\Model\ImportedOrganization;
use Kcms\Features\Organizations\Domain\Model\OrganizationDraft;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;
use Kcms\Features\Organizations\Domain\Model\PaletteColour;
use Kcms\Features\Organizations\Domain\Model\StoredOrganization;
use PHPUnit\Framework\TestCase;

/**
 * Planning an import (PRD 015): which organizations an import adds,
 * changes, takes over, or leaves, and what it writes.
 *
 * @internal
 *
 * @coversNothing
 */
final class ImportPlanTest extends TestCase
{
    private const string SOURCE = 'kv-verbandsverzeichnis';

    private const string GREEN = 'c-green';

    private const string BLACK = 'c-black';

    private const string WHITE = 'c-white';

    public function testAnEntryImportedEarlierIsRecognizedByItsKeyAlsoWhenItsNameChanged(): void
    {
        $plan = self::plan([self::stored('o-1', 'Askania', 'Bonn', key: 'askania')], [self::entry('Askania', ['name' => 'Askania-Burgundia'])]);

        self::assertSame(ImportStepKind::Changed, $plan->steps[0]->kind);
        self::assertSame(['name'], $plan->steps[0]->fields);
        self::assertSame('Askania-Burgundia', self::written($plan)[0]->draft->name);
        self::assertSame('o-1', self::written($plan)[0]->id);
        self::assertSame('slug-o-1', self::written($plan)[0]->slug, 'The slug stays.');
    }

    public function testAFieldTheFileLeavesEmptyKeepsTheStoredValue(): void
    {
        $stored = self::stored('o-1', 'Askania', 'Bonn', key: 'askania', phone: '0228 1', motto: 'Treu');

        $plan = self::plan([$stored], [self::entry('askania', ['name' => 'Askania', 'city' => 'Bonn', 'phone' => '', 'motto' => null])]);

        self::assertSame(ImportStepKind::Unchanged, $plan->steps[0]->kind);
        self::assertSame([], self::written($plan));
    }

    public function testAFieldTheFileFillsReplacesAValueCorrectedByHand(): void
    {
        $stored = self::stored('o-1', 'Askania', 'Bonn', key: 'askania', phone: '0228 2', motto: 'Treu');

        $plan = self::plan([$stored], [self::entry('askania', ['name' => 'Askania', 'city' => 'Bonn', 'phone' => '0228 1'])]);

        self::assertSame(['phone'], $plan->steps[0]->fields);
        self::assertSame('0228 1', self::written($plan)[0]->draft->contact->phone);
        self::assertSame('Treu', self::written($plan)[0]->draft->motto);
    }

    public function testColoursAreReplacedAsAWholeOrKept(): void
    {
        $colours = new ColourChoice([self::GREEN, self::BLACK], self::WHITE, null, null);
        $stored = [self::stored('o-1', 'Askania', 'Bonn', key: 'askania', colours: $colours), self::stored('o-2', 'Zollern', 'Tübingen', key: 'zollern', colours: $colours)];

        $plan = self::plan($stored, [
            self::entry('askania', ['name' => 'Askania', 'city' => 'Bonn', 'colours' => ['stripes' => ['weiss', 'Schwarz']]]),
            self::entry('zollern', ['name' => 'Zollern', 'city' => 'Tübingen']),
        ]);

        self::assertSame(['colours'], $plan->steps[0]->fields);
        self::assertEquals(new ColourChoice([self::WHITE, self::BLACK], null, null, null), self::written($plan)[0]->draft->colours, 'The Grund the file leaves out goes with the colours.');
        self::assertSame(ImportStepKind::Unchanged, $plan->steps[1]->kind);
    }

    public function testTheOneOrganizationAddedByHandWithTheNameAndCityIsTakenOverAndClearedWhereTheFileIsEmpty(): void
    {
        $stored = self::stored('o-1', 'ASKANIA-BURGUNDIA', 'Straßburg', phone: '0228 1', motto: 'Treu');

        $plan = self::plan([$stored], [self::entry('askania', ['name' => 'Askania-Burgundia', 'city' => 'Strassburg', 'type' => 'KStV'])]);

        self::assertSame(ImportStepKind::TakenOver, $plan->steps[0]->kind);
        self::assertSame(['phone', 'motto'], $plan->steps[0]->fields, 'The cleared fields, in the order of the fields.');
        $written = self::written($plan)[0];
        self::assertSame(['o-1', false, self::SOURCE, 'askania'], [$written->id, $written->isNew, $written->importSource, $written->importKey]);
        self::assertSame(['Askania-Burgundia', 'Strassburg', 'KStV', null, null], [$written->draft->name, $written->draft->city, $written->draft->type, $written->draft->contact->phone, $written->draft->motto]);
    }

    public function testSeveralCandidatesForATakeoverLeaveThemAndAddTheEntry(): void
    {
        $plan = self::plan([self::stored('o-1', 'Askania', 'Bonn'), self::stored('o-2', 'askania', 'bonn')], [self::entry('askania', ['name' => 'Askania', 'city' => 'Bonn'])]);

        self::assertSame(ImportStepKind::Added, $plan->steps[0]->kind);
        self::assertTrue($plan->steps[0]->ambiguous);
    }

    public function testAnOrganizationOfAnotherSourceIsNeitherUpdatedNorTakenOver(): void
    {
        $plan = self::plan([self::stored('o-1', 'Askania', 'Bonn', source: 'other', key: 'askania')], [self::entry('askania', ['name' => 'Askania', 'city' => 'Bonn'])]);

        self::assertSame(ImportStepKind::Added, $plan->steps[0]->kind);
        self::assertFalse($plan->steps[0]->ambiguous);
    }

    public function testANewOrganizationGetsASlugAsSavingMakesIt(): void
    {
        $taken = Slug::of('Askania', 'Bonn');
        $stored = new StoredOrganization('o-1', $taken, 'other', 'x', self::draft('Askania', 'Bonn'));

        $written = self::written(self::plan([$stored], [self::entry('a', ['name' => 'Askania', 'city' => 'Bonn']), self::entry('b', ['name' => 'Zollern', 'city' => 'Tübingen'])]));

        self::assertSame([Slug::numbered($taken, 2), Slug::of('Zollern', 'Tübingen')], [$written[0]->slug, $written[1]->slug]);
        self::assertSame(['new-a', 'new-b'], [$written[0]->id, $written[1]->id]);
        self::assertTrue($written[0]->isNew);
        self::assertSame(OrganizationStatus::Active, $written[0]->draft->status);
    }

    public function testColoursThePaletteDoesNotKnowAreNamedOnceAndAdded(): void
    {
        $plan = self::plan([], [
            self::entry('a', ['colours' => ['stripes' => ['Mint', 'Grün'], 'percussion' => ['top' => 'minT']]]),
            self::entry('b', ['colours' => ['stripes' => ['Grün', 'Lachs']]]),
        ]);

        self::assertSame(['Mint', 'Lachs'], $plan->unknownColours);
        $ids = ['mint' => 'c-mint', 'lachs' => 'c-lachs'];
        self::assertEquals(['c-mint' => new ColourDraft('Mint', [], 'mint', false, null), 'c-lachs' => new ColourDraft('Lachs', [], 'lachs', false, null)], $plan->newColours($ids));
        self::assertEquals(new ColourChoice(['c-mint', self::GREEN], null, 'c-mint', 'c-mint'), $plan->writes($ids, ['a' => 'new-a', 'b' => 'new-b'])[0]->draft->colours);
    }

    public function testAMotherTheFileNamesIsFoundInTheFileOrAmongTheEntriesImportedEarlier(): void
    {
        $stored = [self::stored('o-1', 'Bavaria', 'Bonn', key: 'bavaria'), self::stored('o-2', 'Zollern', 'Tübingen', key: 'zollern')];

        $plan = self::plan($stored, [
            self::entry('daughter', ['name' => 'Tochter', 'mother' => 'MOTHER']),
            self::entry('mother', ['name' => 'Mutter']),
            self::entry('zollern', ['name' => 'Zollern', 'city' => 'Tübingen', 'mother' => 'bavaria']),
        ]);

        self::assertSame([], $plan->unresolved);
        $written = self::written($plan);
        self::assertSame('new-mother', $written[0]->draft->motherId);
        self::assertSame(['mother'], $plan->steps[2]->fields);
        self::assertSame('o-1', $written[2]->draft->motherId);
    }

    public function testAKeyNoOrganizationHasIsNamedAndLeavesTheFieldAsItIs(): void
    {
        $stored = [self::stored('o-1', 'Bavaria', 'Bonn', source: 'other', key: 'bavaria'), self::stored('o-2', 'Zollern', 'Tübingen', key: 'zollern', motherId: 'o-1')];

        $plan = self::plan($stored, [
            self::entry('zollern', ['name' => 'Zollern', 'city' => 'Tübingen', 'mother' => 'bavaria']),
            self::entry('new', ['status' => 'merged', 'mergedInto' => 'gone']),
        ]);

        self::assertEquals([new ImportUnresolved('zollern', 'mother', 'bavaria'), new ImportUnresolved('new', 'mergedInto', 'gone')], $plan->unresolved);
        self::assertSame(ImportStepKind::Unchanged, $plan->steps[0]->kind);
        self::assertNull(self::written($plan)[0]->draft->mergedIntoId);
    }

    public function testImportingWhatTheImportWroteChangesNothing(): void
    {
        $entries = [
            self::entry('mother', ['name' => 'Mutter', 'colours' => ['stripes' => ['Mint', 'Grün']]]),
            self::entry('daughter', ['name' => 'Tochter', 'mother' => 'mother', 'founded' => '1890-05']),
        ];
        $first = self::plan([], $entries);
        $stored = [];
        foreach ($first->writes(['mint' => 'c-mint'], ['mother' => 'new-mother', 'daughter' => 'new-daughter']) as $written) {
            $stored[] = new StoredOrganization($written->id, $written->slug, $written->importSource, $written->importKey, $written->draft);
        }
        $palette = [...self::palette(), new PaletteColour('c-mint', 'Mint', [], 'mint', false, null, 1)];

        $again = ImportPlan::of(self::byId($stored), $palette, self::file($entries));

        self::assertSame([ImportStepKind::Unchanged, ImportStepKind::Unchanged], array_map(static fn ($step): ImportStepKind => $step->kind, $again->steps));
        self::assertSame([], $again->unknownColours);
    }

    /**
     * @param list<StoredOrganization>   $stored
     * @param list<array<string, mixed>> $entries
     */
    private static function plan(array $stored, array $entries): ImportPlan
    {
        return ImportPlan::of(self::byId($stored), self::palette(), self::file($entries));
    }

    /**
     * What the plan writes, with the ID new-<key> for each added entry.
     *
     * @return list<ImportedOrganization>
     */
    private static function written(ImportPlan $plan): array
    {
        $ids = [];
        foreach ($plan->steps as $step) {
            $ids[mb_strtolower($step->entry->key)] = 'new-'.mb_strtolower($step->entry->key);
        }

        return $plan->writes([], $ids);
    }

    /**
     * @param list<StoredOrganization> $stored
     *
     * @return array<string, StoredOrganization>
     */
    private static function byId(array $stored): array
    {
        $byId = [];
        foreach ($stored as $organization) {
            $byId[$organization->id] = $organization;
        }

        return $byId;
    }

    /**
     * @param list<array<string, mixed>> $entries
     */
    private static function file(array $entries): ImportFile
    {
        $file = ImportFile::parse(json_encode(['format' => 'kcms.organizations', 'version' => 1, 'source' => self::SOURCE, 'organizations' => $entries], JSON_THROW_ON_ERROR), 2026);
        self::assertInstanceOf(ImportFile::class, $file);

        return $file;
    }

    /**
     * An entry with the key, the name Testbund, and the city Bonn, with
     * the fields replaced.
     *
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private static function entry(string $key, array $fields = []): array
    {
        return $fields + ['key' => $key, 'name' => 'Testbund', 'city' => 'Bonn'];
    }

    /**
     * @return list<PaletteColour>
     */
    private static function palette(): array
    {
        return [
            new PaletteColour(self::GREEN, 'Grün', ['gruen'], 'grün', false, '#1E7B34', 0),
            new PaletteColour(self::BLACK, 'Schwarz', [], 'schwarz', false, '#1C1B1F', 0),
            new PaletteColour(self::WHITE, 'Weiß', ['weiss'], 'weiß', false, '#FFFFFF', 0),
        ];
    }

    private static function stored(
        string $id,
        string $name,
        string $city,
        ?string $source = null,
        ?string $key = null,
        ?string $phone = null,
        ?string $motto = null,
        ?ColourChoice $colours = null,
        ?string $motherId = null,
    ): StoredOrganization {
        return new StoredOrganization($id, 'slug-'.$id, null === $key ? null : $source ?? self::SOURCE, $key, self::draft($name, $city, $phone, $motto, $colours, $motherId));
    }

    private static function draft(string $name, string $city, ?string $phone = null, ?string $motto = null, ?ColourChoice $colours = null, ?string $motherId = null): OrganizationDraft
    {
        return new OrganizationDraft(
            $name,
            null,
            null,
            null,
            null,
            $city,
            new ContactDetails(null, null, null, null, $phone, null),
            null,
            null,
            $motto,
            null,
            null,
            null,
            OrganizationStatus::Active,
            $motherId,
            null,
            $colours,
        );
    }
}
