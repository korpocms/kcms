<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Semesters\DataAccess\SqlSemesterStore;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Internal\AssignmentSearch;
use Kcms\Features\Semesters\Domain\Internal\SemesterSearch;
use Kcms\Features\Semesters\Domain\Internal\SemesterService;
use Kcms\Features\Semesters\Domain\Ports\SemesterStore;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Semesters feature (ADR 026).
 */
final class SemestersAssembly
{
    private ?SemesterService $semesters = null;

    private ?SemesterStore $store = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
        private readonly MemberDirectory $members,
    ) {}

    public function semesters(): SemesterService
    {
        return $this->semesters ??= new SemesterService($this->store(), $this->members);
    }

    public function semesterSearch(): SemesterSearch
    {
        return new SemesterSearch($this->store());
    }

    public function assignmentSearch(): AssignmentSearch
    {
        return new AssignmentSearch($this->store(), $this->members);
    }

    private function store(): SemesterStore
    {
        return $this->store ??= new SqlSemesterStore($this->persistence, $this->logger);
    }
}
