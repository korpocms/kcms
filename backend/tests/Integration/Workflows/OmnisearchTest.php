<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Workflows;

use Kcms\App\Workflows\AssignmentsSearchSource;
use Kcms\App\Workflows\FilesMaintenanceLock;
use Kcms\App\Workflows\FilesSearchSource;
use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\App\Workflows\MembersSearchSource;
use Kcms\App\Workflows\SemestersSearchSource;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchFacade;
use Kcms\Features\Omnisearch\Presentation\Api\Controllers\OmnisearchQueryController;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Integration\Files\FilesTestGroups;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * v1/omnisearch.query with the sources of App/Workflows on the real
 * facades, from the request body to the response, against the database.
 * Every response is checked against the bundled spec. The test removes
 * the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 *
 * @phpstan-type Result array{kind: string, title: string, details: list<array{type: string, value: string, highlights: list<list<int>>}>, highlights: list<list<int>>, score: float|int, target: array<string, null|string>, guessed: bool}
 * @phpstan-type Answer array{best: null|Result, kinds: list<array{kind: string, results: list<Result>, total: int, isUnavailable: bool, directoryId: null|string}>, related: list<Result>}
 */
final class OmnisearchTest extends DatabaseTestCase
{
    private const array KINDS = ['member', 'semester', 'charge', 'office', 'file'];

    private string $member = '';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeRows();
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $member = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())->saveMember(null, 'Paula', 'Omniweber', $this->testStatus(), '2000-01-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->member = $member->id;
        $connection = $this->persistence->connection();
        $connection->executeStatement("UPDATE members_member SET nickname = 'Omnifux' WHERE id = ?", [$this->member]);
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES ('os-test-ws', 'WS 2331/32', '2331-10-01'), ('os-test-ss', 'SS 2332', '2332-04-01')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES ('os-test-senior', 'Omnisenior', 0, 'x', 1), ('os-test-kassenwart', 'Omnikassenwart', 1, NULL, 0)");
        $connection->executeStatement(
            "INSERT INTO semesters_assignment (semester_id, position_id, member_ref, is_discharged) VALUES ('os-test-ws', 'os-test-senior', ?, 1), ('os-test-ss', 'os-test-kassenwart', ?, NULL)",
            [$this->member, $this->member],
        );
    }

    protected function tearDown(): void
    {
        $this->removeRows();
        $this->persistence->connection()->executeStatement('DELETE FROM members_member WHERE id = ?', [$this->member]);
        parent::tearDown();
    }

    public function testAMemberFoundByNameComesFirstWithTheirLatestChargen(): void
    {
        $body = self::body($this->query(self::everyKind(['words' => ['Omniweber']]), ['members.view', 'semesters.view']));

        $best = $body['best'];
        self::assertNotNull($best);
        self::assertSame('member', $best['kind']);
        self::assertSame('Paula Omniweber', $best['title']);
        self::assertSame([[6, 15]], $best['highlights']);
        self::assertSame(['type' => 'member', 'id' => $this->member, 'directoryId' => null, 'semesterId' => null, 'positionId' => null, 'memberId' => null], $best['target']);
        self::assertSame(['type' => 'text', 'value' => 'Omnifux', 'highlights' => []], $best['details'][0], 'The Biername did not match.');
        self::assertContains(['type' => 'text', 'value' => 'Teststatus', 'highlights' => []], $best['details']);
        self::assertFalse($best['guessed']);
        self::assertSame(['Omnikassenwart SS 2332', 'Omnisenior WS 2331/32'], array_column($body['related'], 'title'), 'Newest first.');
        self::assertSame(['office', 'charge'], array_column($body['related'], 'kind'));
        self::assertSame(
            ['type' => 'assignment', 'id' => null, 'directoryId' => null, 'semesterId' => 'os-test-ws', 'positionId' => 'os-test-senior', 'memberId' => $this->member],
            $body['related'][1]['target'],
        );
        self::assertSame([['type' => 'text', 'value' => 'Paula Omniweber', 'highlights' => []], ['type' => 'flag', 'value' => 'discharged', 'highlights' => []]], $body['related'][1]['details']);
        self::assertSame([false, false], array_column($body['related'], 'guessed'));
        $kinds = array_column($body['kinds'], null, 'kind');
        self::assertSame('member', $body['kinds'][0]['kind']);
        self::assertSame(1, $kinds['member']['total']);
        self::assertSame(['Omnisenior WS 2331/32'], array_column($kinds['charge']['results'], 'title'));
        self::assertSame(0, $kinds['file']['total']);
        self::assertFalse($kinds['file']['isUnavailable']);
    }

    public function testAMatchedBiernameIsHighlighted(): void
    {
        $body = self::body($this->query([['kind' => 'member', 'criteria' => [self::criteria(['words' => ['Omnifu'], 'filters' => [['name' => 'status', 'values' => ['Teststatus'], 'negated' => false]]])]]], ['members.view']));

        $best = $body['best'];
        self::assertNotNull($best);
        self::assertSame('Paula Omniweber', $best['title']);
        self::assertSame([], $best['highlights']);
        self::assertSame(['type' => 'text', 'value' => 'Omnifux', 'highlights' => [[0, 6]]], $best['details'][0]);
        self::assertFalse($best['guessed']);
    }

    public function testATypoInTheNameIsAGuess(): void
    {
        $body = self::body($this->query([['kind' => 'member', 'criteria' => [self::criteria(['words' => ['Omniwebr'], 'filters' => [['name' => 'status', 'values' => ['Teststatus'], 'negated' => false]]])]]], ['members.view']));

        $best = $body['best'];
        self::assertNotNull($best);
        self::assertSame('Paula Omniweber', $best['title']);
        self::assertTrue($best['guessed']);
        self::assertTrue($body['kinds'][0]['results'][0]['guessed']);
    }

    public function testAChargeFilterFindsOnlyChargen(): void
    {
        $body = self::body($this->query(
            [['kind' => 'charge', 'criteria' => [self::criteria([
                'filters' => [['name' => 'position', 'values' => ['x'], 'negated' => false]],
                'dates' => [['field' => 'start', 'from' => '2331-01-01', 'to' => '2332-12-31']],
            ])]]],
            ['members.view', 'semesters.view'],
        ));

        self::assertSame(['charge'], array_column($body['kinds'], 'kind'));
        self::assertSame(['Omnisenior WS 2331/32'], array_column($body['kinds'][0]['results'], 'title'));
        self::assertSame(1, $body['kinds'][0]['total']);
        self::assertSame('Omnisenior WS 2331/32', $body['best']['title'] ?? null);
        self::assertSame([], $body['related'], 'Only a member has related results.');
    }

    public function testChargenAreEmptyWithoutSemestersView(): void
    {
        $body = self::body($this->query(self::everyKind(['words' => ['Omniweber']]), ['members.view']));

        $kinds = array_column($body['kinds'], null, 'kind');
        self::assertSame('Paula Omniweber', $body['best']['title'] ?? null);
        self::assertSame(['kind' => 'charge', 'results' => [], 'total' => 0, 'isUnavailable' => false, 'directoryId' => null], $kinds['charge']);
        self::assertSame(0, $kinds['semester']['total']);
        self::assertSame([], $body['related']);
    }

    public function testInvalidQueriesAreRefused(): void
    {
        $unknown = $this->query([['kind' => 'member', 'criteria' => [self::criteria(['filters' => [['name' => 'folder', 'values' => ['Vorstand'], 'negated' => false]]])]]], ['members.view']);
        self::assertSame(422, $unknown->status);

        /** @var array{code: int} $problem */
        $problem = json_decode($unknown->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertSame(1, $problem['code']);

        $tooMany = $this->query([['kind' => 'member', 'criteria' => [self::criteria(['words' => array_fill(0, 6, 'a'), 'phrases' => array_fill(0, 5, 'b c')])]]], ['members.view']);
        self::assertSame(400, $tooMany->status);

        self::assertSame(400, $this->query([['kind' => 'member', 'criteria' => []]], ['members.view'])->status);
        self::assertSame(401, $this->query(self::everyKind(['words' => ['Omniweber']]), null)->status);
    }

    /**
     * @param list<array<string, mixed>> $kinds
     * @param null|list<string>          $permissions null for an anonymous caller
     */
    private function query(array $kinds, ?array $permissions): Response
    {
        $security = new Security(new NullLogger());
        if (null !== $permissions) {
            $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        }
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());
        $semesters = new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory($members));
        $files = new FilesFacade($this->persistence, new SystemClock(), $security, new NullLogger(), sys_get_temp_dir().'/kcms-omnisearch-test', self::nobody(), new FilesMaintenanceLock(), new FilesTestGroups());
        $controller = new OmnisearchQueryController(new OmnisearchFacade($security, [
            new MembersSearchSource($members),
            new SemestersSearchSource($semesters),
            new AssignmentsSearchSource($semesters, $security),
            new FilesSearchSource($files),
        ]));
        $response = $controller->handle(new Request('POST', '/api/v1/omnisearch.query', ['content-type' => 'application/json'], json_encode(['kinds' => $kinds], JSON_THROW_ON_ERROR)));
        ApiSpecification::bundled()->assertResponseMatches('v1/omnisearch.query', $response);

        return $response;
    }

    /**
     * @param array<string, mixed> $criteria
     *
     * @return list<array<string, mixed>>
     */
    private static function everyKind(array $criteria): array
    {
        return array_map(static fn (string $kind): array => ['kind' => $kind, 'criteria' => [self::criteria($criteria)]], self::KINDS);
    }

    /**
     * @param array<string, mixed> $criteria
     *
     * @return array<string, mixed>
     */
    private static function criteria(array $criteria): array
    {
        return $criteria + ['words' => [], 'phrases' => [], 'excluded' => [], 'filters' => [], 'dates' => []];
    }

    private static function nobody(): PersonNames
    {
        return new readonly class implements PersonNames {
            #[\NoDiscard]
            public function namesOf(array $userRefs): array
            {
                return array_fill_keys($userRefs, 'Unbekannt');
            }
        };
    }

    /**
     * @return Answer
     */
    private static function body(Response $response): array
    {
        /** @var Answer $body */
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertSame(200, $response->status);

        return $body;
    }

    private function removeRows(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id LIKE 'os-test-%'");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id LIKE 'os-test-%'");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id LIKE 'os-test-%'");
    }
}
