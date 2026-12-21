<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Semesters\DataAccess\SqlSemesterStore;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Internal\SemesterService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Semesters feature (ADR 026).
 */
final class SemestersAssembly
{
    private ?SemesterService $semesters = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
        private readonly MemberDirectory $members,
    ) {}

    public function semesters(): SemesterService
    {
        return $this->semesters ??= new SemesterService(new SqlSemesterStore($this->persistence, $this->logger), $this->members);
    }
}
