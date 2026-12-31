<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Chargieren\Domain\Internal;

use Kcms\Features\Chargieren\Domain\Internal\AddParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Internal\Calendar;
use Kcms\Features\Chargieren\Domain\Internal\DateBySlugFailure;
use Kcms\Features\Chargieren\Domain\Internal\DateService;
use Kcms\Features\Chargieren\Domain\Internal\DeleteDateFailure;
use Kcms\Features\Chargieren\Domain\Internal\RemoveParticipantFailure;
use Kcms\Features\Chargieren\Domain\Internal\SaveDateFailure;
use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
use Kcms\Features\Chargieren\Domain\Model\DateDraft;
use Kcms\Features\Chargieren\Domain\Model\ListedDate;
use Kcms\Features\Chargieren\Domain\Ports\AddParticipantsFailure as StoreAddParticipantsFailure;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Chargieren\Fakes\InMemoryDateStore;
use PHPUnit\Framework\TestCase;

/**
 * Saving Chargiertermine (PRD 016): what is refused, the day, the slug,
 * the sequence, and cancellation.
 *
 * @internal
 *
 * @coversNothing
 */
final class DateServiceTest extends TestCase
{
    private InMemoryDateStore $store;

    private FrozenClock $clock;

    private DateService $dates;

    protected function setUp(): void
    {
        $this->store = new InMemoryDateStore();
        $this->clock = new FrozenClock();
        $this->dates = new DateService($this->store, $this->clock);
    }

    public function testInvalidDatesAreRefused(): void
    {
        self::assertSame(SaveDateFailure::NameMissing, $this->dates->saveDate(self::draft(name: '  '), []));
        self::assertSame(SaveDateFailure::UnknownHost, $this->dates->saveDate(self::draft(hostId: 'o-2'), ['o-1']));
        self::assertSame(SaveDateFailure::UnknownDate, $this->dates->saveDate(self::draft(id: 'd-unknown'), []));
        self::assertSame([], $this->store->dates);
    }

    public function testATimedDateLastsUntilTheEndOfItsDay(): void
    {
        $date = $this->saved(self::draft());

        self::assertSame('2027-05-15', Calendar::day($date));
        self::assertSame('2027-05-15 17:00:00', $date->startsAt->format('Y-m-d H:i:s'));
        self::assertSame('2027-05-15 21:59:59', Calendar::endsAt($date)->format('Y-m-d H:i:s'), 'One second before midnight in Berlin.');
    }

    public function testATimedDateOnTheDayTheClocksChangeStillEndsBeforeMidnight(): void
    {
        // Summer time begins on 2027-03-28 at 2 o'clock.
        $date = $this->saved(self::draft(startsAt: '2027-03-28 00:30:00'));

        self::assertSame('2027-03-28 21:59:59', Calendar::endsAt($date)->format('Y-m-d H:i:s'));
    }

    public function testAnAllDayDateTakesTheDayInTheInstanceTimeZone(): void
    {
        // 22:00 UTC on the 14th is midnight of the 15th in Berlin.
        $date = $this->saved(self::draft(startsAt: '2027-05-14 22:00:00', isAllDay: true));

        self::assertSame('2027-05-15 00:00:00', $date->startsAt->format('Y-m-d H:i:s'), 'Stored as a day without a zone.');
        self::assertSame('2027-05-15-125-stiftungsfest', $date->slug);
        self::assertSame('2027-05-15', Calendar::day($date));
        self::assertSame(['2027-05-14 22:00:00', '2027-05-14 22:00:00'], [Calendar::startsAt($date)->format('Y-m-d H:i:s'), Calendar::endsAt($date)->format('Y-m-d H:i:s')]);
    }

    public function testTheOwnDatesReachBackToTheDayOneYearAgo(): void
    {
        // One year before now is 2025-12-21 in Berlin, which begins at 23:00 UTC on the 20th.
        $days = [
            'day before' => ['2025-12-20 22:59:59', false],
            'all day before' => ['2025-12-19 23:00:00', true],
            'first moment' => ['2025-12-20 23:00:00', false],
            'all day' => ['2025-12-20 23:00:00', true],
            'coming' => ['2027-05-15 17:00:00', false],
            'without me' => ['2027-05-16 17:00:00', false],
        ];
        foreach ($days as $name => [$startsAt, $isAllDay]) {
            $id = $this->saved(self::draft(name: $name, startsAt: $startsAt, isAllDay: $isAllDay))->id;
            self::assertInstanceOf(ChargierenDate::class, $this->dates->addParticipants($id, ['without me' === $name ? 'm-2' : 'm-1']));
        }

        $own = $this->dates->ownDates('m-1');

        self::assertIsArray($own);
        self::assertSame(['first moment', 'all day', 'coming'], array_map(static fn (ChargierenDate $date): string => $date->name, $own));
    }

    public function testTheSlugIsGeneratedOnceAndUnique(): void
    {
        $first = $this->saved(self::draft());
        $second = $this->saved(self::draft());
        $renamed = $this->saved(self::draft(id: $first->id, name: 'Frühjahrskommers', startsAt: '2027-06-01 17:00:00'));

        self::assertSame(['2027-05-15-125-stiftungsfest', '2027-05-15-125-stiftungsfest-2'], [$first->slug, $second->slug]);
        self::assertSame($first->slug, $renamed->slug);
        self::assertSame('Frühjahrskommers', $renamed->name);
        self::assertEquals($renamed, $this->dates->dateBySlug($first->slug));
        self::assertSame(DateBySlugFailure::UnknownDate, $this->dates->dateBySlug('2027-06-01-fruehjahrskommers'));
    }

    public function testEveryChangeIncrementsTheSequenceAndCancellingKeepsItsTime(): void
    {
        $created = $this->saved(self::draft());
        $cancelled = $this->saved(self::draft(id: $created->id, isCancelled: true));
        $this->clock->advance(3600);
        $stillCancelled = $this->saved(self::draft(id: $created->id, isCancelled: true));
        $back = $this->saved(self::draft(id: $created->id));

        self::assertSame([0, 1, 2, 3], [$created->sequence, $cancelled->sequence, $stillCancelled->sequence, $back->sequence]);
        self::assertEquals($cancelled->cancelledAt, $stillCancelled->cancelledAt);
        self::assertNull($back->cancelledAt);
        self::assertEquals($created->createdAt, $back->createdAt);
    }

    public function testTextsAreTrimmedAndTheHostIsKept(): void
    {
        $date = $this->saved(self::draft(name: ' Kommers ', hostId: 'o-1', location: ' Festsaal ', dressCode: ' Vollwichs '), ['o-1']);

        self::assertSame(['Kommers', 'o-1', 'Festsaal', 'Vollwichs'], [$date->name, $date->hostId, $date->location, $date->dressCode]);
    }

    public function testDeletingNeedsAnExistingDate(): void
    {
        $date = $this->saved(self::draft());

        self::assertNull($this->dates->deleteDate($date->id));
        self::assertSame(DeleteDateFailure::UnknownDate, $this->dates->deleteDate($date->id));
    }

    public function testParticipantsAreAddedOnceAndRemovedWithoutChangingTheDate(): void
    {
        $date = $this->saved(self::draft());

        self::assertEquals($date, $this->dates->addParticipants($date->id, ['m-1']));
        self::assertEquals($date, $this->dates->addParticipants($date->id, ['m-2', 'm-1']), 'Who takes part already stays, and the sequence too.');
        self::assertSame(['m-1', 'm-2'], $this->dates->participants($date->id));
        self::assertEquals($date, $this->dates->removeParticipant($date->id, 'm-1'));
        self::assertEquals($date, $this->dates->removeParticipant($date->id, 'm-1'), 'Removing twice is fine.');
        self::assertSame(['m-2'], $this->dates->participants($date->id));
        self::assertEquals($date, $this->store->findDate($date->id));
    }

    public function testNobodyIsAddedToACancelledDateButRemovingWorks(): void
    {
        $date = $this->saved(self::draft());
        self::assertInstanceOf(ChargierenDate::class, $this->dates->addParticipants($date->id, ['m-1', 'm-2']));
        $this->saved(self::draft(id: $date->id, isCancelled: true));

        self::assertSame(AddParticipantsFailure::Cancelled, $this->dates->addParticipants($date->id, ['m-3']));
        self::assertInstanceOf(ChargierenDate::class, $this->dates->removeParticipant($date->id, 'm-1'));
        self::assertSame(['m-2'], $this->dates->participants($date->id));
    }

    public function testParticipantsNeedAnExistingDate(): void
    {
        self::assertSame(AddParticipantsFailure::UnknownDate, $this->dates->addParticipants('d-unknown', ['m-1']));
        self::assertSame(RemoveParticipantFailure::UnknownDate, $this->dates->removeParticipant('d-unknown', 'm-1'));

        $date = $this->saved(self::draft());
        $this->store->addFailure = StoreAddParticipantsFailure::UnknownDate;
        self::assertSame(AddParticipantsFailure::UnknownDate, $this->dates->addParticipants($date->id, ['m-1']), 'Deleted between reading and adding.');
        $this->store->addFailure = StoreAddParticipantsFailure::DatabaseFailed;
        self::assertSame(AddParticipantsFailure::DatabaseFailed, $this->dates->addParticipants($date->id, ['m-1']));
    }

    public function testAForgottenMemberLeavesEveryDate(): void
    {
        [$first, $second] = [$this->saved(self::draft()), $this->saved(self::draft())];
        foreach ([$first, $second] as $date) {
            self::assertInstanceOf(ChargierenDate::class, $this->dates->addParticipants($date->id, ['m-1', 'm-2']));
        }

        self::assertNull($this->dates->forget('m-1'));
        self::assertSame([['m-2'], ['m-2']], [$this->dates->participants($first->id), $this->dates->participants($second->id)]);
    }

    public function testARangeHoldsTheDatesOfItsDaysInTheInstanceTimeZone(): void
    {
        // In May, midnight in Berlin is 22:00 UTC of the day before.
        $this->saved(self::draft(name: 'before', startsAt: '2027-04-30 21:59:59'));
        $this->saved(self::draft(name: 'last evening', startsAt: '2027-05-31 21:59:00'));
        $this->saved(self::draft(name: 'first minute', startsAt: '2027-04-30 22:00:00'));
        $this->saved(self::draft(name: 'after', startsAt: '2027-05-31 22:00:00'));
        $this->saved(self::draft(name: 'all day before', startsAt: '2027-04-29 22:00:00', isAllDay: true));
        $this->saved(self::draft(name: 'all day last', startsAt: '2027-05-30 22:00:00', isAllDay: true));
        $this->saved(self::draft(name: 'all day first', startsAt: '2027-04-30 22:00:00', isAllDay: true));
        $this->saved(self::draft(name: 'all day after', startsAt: '2027-05-31 22:00:00', isAllDay: true));

        $dates = $this->dates->dates('2027-05-01', '2027-06-01', null);

        self::assertIsArray($dates);
        self::assertSame(
            [['2027-05-01', 'all day first'], ['2027-05-01', 'first minute'], ['2027-05-31', 'all day last'], ['2027-05-31', 'last evening']],
            array_map(static fn (ListedDate $listed): array => [Calendar::day($listed->date), $listed->date->name], $dates),
            'By start, an all-day date before the times of its day.',
        );
        self::assertSame([], $this->dates->dates('2027-05-01', '2027-05-01', null), 'The last day is not included.');
    }

    public function testTheSpanIsInDaysOfTheInstanceTimeZone(): void
    {
        self::assertSame([], $this->dates->span());

        $this->saved(self::draft(startsAt: '2027-04-30 22:00:00'));
        self::assertSame(['2027-05-01', '2027-05-01'], $this->dates->span());

        $this->saved(self::draft(startsAt: '2027-06-04 22:00:00', isAllDay: true));
        self::assertSame(['2027-05-01', '2027-06-05'], $this->dates->span());
    }

    /**
     * @param list<string> $hostIds
     */
    private function saved(DateDraft $draft, array $hostIds = []): ChargierenDate
    {
        $date = $this->dates->saveDate($draft, $hostIds);
        self::assertInstanceOf(ChargierenDate::class, $date);

        return $date;
    }

    private static function draft(
        ?string $id = null,
        string $name = '125. Stiftungsfest',
        string $startsAt = '2027-05-15 17:00:00',
        bool $isAllDay = false,
        string $location = '',
        string $dressCode = '',
        ?string $hostId = null,
        bool $isCancelled = false,
    ): DateDraft {
        return new DateDraft($id, $name, new \DateTimeImmutable($startsAt, new \DateTimeZone('UTC')), $isAllDay, $location, $dressCode, $hostId, $isCancelled);
    }
}
