<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\PublicApi;

use Kcms\Features\Packages\Domain\Model\CoreUpdates;
use Kcms\Features\Packages\Domain\Model\CurrentUpdate;
use Kcms\Features\Packages\Domain\Model\CurrentUpdateState;
use Kcms\Features\Packages\Domain\Model\FailedAttempt;
use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\InstalledPackage;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\SourceCheck;
use Kcms\Features\Packages\Domain\Model\UpdateCandidate;
use Kcms\Features\Packages\Domain\Model\UpdateMode as ModelUpdateMode;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\PublicApi\CompletedUpdate;
use Kcms\Features\Packages\Domain\PublicApi\FailedUpdateAttempt;
use Kcms\Features\Packages\Domain\PublicApi\FailedUpdateStep;
use Kcms\Features\Packages\Domain\PublicApi\LastUpdateCheck;
use Kcms\Features\Packages\Domain\PublicApi\UpdateMode;
use Kcms\Features\Packages\Domain\PublicApi\UpdatesOverview;
use Kcms\Features\Packages\Domain\PublicApi\UpdatesOverviewMapper;
use Kcms\Features\Packages\Domain\PublicApi\UpdateState;
use Kcms\Features\Packages\Domain\PublicApi\UpdateView;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class UpdatesOverviewMapperTest extends TestCase
{
    public function testTheOverviewIsMappedWithTheAddressOfTheChanges(): void
    {
        $now = new \DateTimeImmutable('2026-12-31T12:00:00+00:00');
        $retryAt = $now->modify('+1 hour');
        $current = new CurrentUpdate(self::update('0.1.1-alpha.2', $now), CurrentUpdateState::Failed, failure: new FailedAttempt(UpdateStep::Snapshot, 'snapshot: No.', $now, $retryAt));

        self::assertEquals(
            new UpdatesOverview(
                '0.1.1-alpha.1',
                UpdateMode::Manual,
                new LastUpdateCheck($now, true),
                new CompletedUpdate('0.1.1-alpha.1', $now),
                new UpdateView(
                    'update-0.1.1-alpha.2',
                    '0.1.1-alpha.2',
                    'https://github.com/korpocms/kcms/compare/v0.1.1-alpha.1...v0.1.1-alpha.2',
                    UpdateState::Failed,
                    null,
                    new FailedUpdateAttempt(FailedUpdateStep::Snapshot, 'snapshot: No.', $now, $retryAt),
                ),
            ),
            UpdatesOverviewMapper::overview(new CoreUpdates('0.1.1-alpha.1', ModelUpdateMode::Manual, new SourceCheck($now, true), self::update('0.1.1-alpha.1', $now), $current)),
        );
    }

    private static function update(string $version, \DateTimeImmutable $now): PackageUpdate
    {
        return PackageUpdate::found('update-'.$version, new UpdateCandidate(
            new InstalledPackage('kcms-core', PackageType::Core, '0.1.0', 'source-1'),
            new IndexEntry('kcms-core', PackageType::Core, $version, ['php' => '>=8.5'], [], 'packages/a.zip', 1, str_repeat('0', 64)),
        ), $now);
    }
}
