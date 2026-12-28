<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Semesters;

use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Controllers\AssignmentsSearchController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SemestersSearchController;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * v1/semesters.search and v1/semesters.assignments.search from the
 * request body to the response, against the database. Every response is
 * checked against the bundled spec. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemestersSearchApiTest extends DatabaseTestCase
{
    private string $member = '';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeRows();
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $member = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())->saveMember(null, 'Paula', 'Suchtest', $this->testStatus(), '2000-01-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->member = $member->id;
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES ('sa-test-ws', 'WS 2321/22', '2321-10-01'), ('sa-test-ss', 'SS 2322', '2322-04-01')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES ('sa-test-senior', 'Senior', 0, 'x', 1)");
        $connection->executeStatement("INSERT INTO semesters_assignment (semester_id, position_id, member_ref, is_discharged) VALUES ('sa-test-ws', 'sa-test-senior', ?, 1)", [$this->member]);
    }

    protected function tearDown(): void
    {
        $this->removeRows();
        $this->persistence->connection()->executeStatement('DELETE FROM members_member WHERE id = ?', [$this->member]);
        parent::tearDown();
    }

    public function testSemestersAreSearched(): void
    {
        $body = [
            'words' => ['2321'],
            'phrases' => [],
            'excluded' => [],
            'starts' => [['from' => '2321-01-01']],
            'ends' => [['to' => '2399-12-31']],
            'sort' => ['field' => 'relevance', 'direction' => 'desc'],
            'offset' => 0,
            'limit' => 10,
        ];

        $response = $this->call('v1/semesters.search', $body, ['semesters.view']);

        self::assertSame(200, $response->status);
        self::assertSame([
            'semesters' => [[
                'id' => 'sa-test-ws',
                'displayName' => 'WS 2321/22',
                'startsOn' => '2321-10-01',
                'endsOn' => '2322-03-31',
                'score' => 4,
                'guessed' => false,
                'highlights' => [[3, 7]],
            ]],
            'total' => 1,
        ], self::body($response));
        $guessed = self::body($this->call('v1/semesters.search', ['words' => ['2321/23']] + $body, ['semesters.view']));
        self::assertIsArray($guessed['semesters']);
        self::assertIsArray($guessed['semesters'][0]);
        self::assertSame(['sa-test-ws', true], [$guessed['semesters'][0]['id'], $guessed['semesters'][0]['guessed']], 'A typo is a guess.');
        self::assertSame(403, $this->call('v1/semesters.search', $body, ['members.view'])->status);
        self::assertSame(400, $this->call('v1/semesters.search', ['limit' => 0] + $body, ['semesters.view'])->status);
    }

    public function testAssignmentsAreSearched(): void
    {
        $body = [
            'words' => [],
            'phrases' => [],
            'excluded' => [],
            'members' => [['values' => ['Suchtest'], 'negated' => false]],
            'semesters' => [],
            'positions' => [['values' => ['X'], 'negated' => false]],
            'kinds' => ['charge'],
            'discharged' => ['yes'],
            'starts' => [['from' => '2321-01-01', 'to' => '2321-12-31']],
            'sort' => ['field' => 'relevance', 'direction' => 'desc'],
            'offset' => 0,
            'limit' => 10,
        ];

        $response = $this->call('v1/semesters.assignments.search', $body, ['semesters.view', 'members.view']);

        self::assertSame(200, $response->status);
        self::assertSame([
            'assignments' => [[
                'semesterId' => 'sa-test-ws',
                'semesterName' => 'WS 2321/22',
                'startsOn' => '2321-10-01',
                'positionId' => 'sa-test-senior',
                'positionName' => 'Senior',
                'abbreviation' => 'x',
                'isCharge' => true,
                'memberId' => $this->member,
                'memberName' => 'Paula Suchtest',
                'isDischarged' => true,
                'score' => null,
                'guessed' => false,
                'highlights' => ['positionName' => [], 'semesterName' => [], 'memberName' => []],
            ]],
            'total' => 1,
        ], self::body($response));
        $found = self::body($this->call('v1/semesters.assignments.search', ['words' => ['Suchtest'], 'members' => []] + $body, ['semesters.view', 'members.view']));
        self::assertIsArray($found['assignments']);
        self::assertIsArray($found['assignments'][0]);
        self::assertSame(['positionName' => [], 'semesterName' => [], 'memberName' => [[6, 14]]], $found['assignments'][0]['highlights']);
        self::assertFalse($found['assignments'][0]['guessed']);
        $guessed = self::body($this->call('v1/semesters.assignments.search', ['words' => ['Suchtst'], 'members' => []] + $body, ['semesters.view', 'members.view']));
        self::assertIsArray($guessed['assignments']);
        self::assertIsArray($guessed['assignments'][0]);
        self::assertTrue($guessed['assignments'][0]['guessed'], 'A typo is a guess.');
        self::assertSame(403, $this->call('v1/semesters.assignments.search', $body, ['semesters.view'])->status, 'Member names need members.view.');
        self::assertSame(400, $this->call('v1/semesters.assignments.search', ['kinds' => ['amt']] + $body, ['semesters.view', 'members.view'])->status);
    }

    /**
     * @param array<string, mixed> $body
     * @param list<string>         $permissions
     */
    private function call(string $operation, array $body, array $permissions): Response
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $semesters = new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())));
        $handler = match ($operation) {
            'v1/semesters.search' => new SemestersSearchController($semesters),
            default => new AssignmentsSearchController($semesters),
        };
        $response = self::handle($handler, $operation, $body);
        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function handle(OperationHandler $handler, string $operation, array $body): Response
    {
        return $handler->handle(new Request('POST', '/api/'.$operation, ['content-type' => 'application/json'], json_encode($body, JSON_THROW_ON_ERROR)));
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }

    private function removeRows(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id LIKE 'sa-test-%'");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id LIKE 'sa-test-%'");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id LIKE 'sa-test-%'");
    }
}
