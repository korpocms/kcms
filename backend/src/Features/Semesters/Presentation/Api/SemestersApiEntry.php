<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Controllers\AssignmentsAddController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\AssignmentsDischargeController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\AssignmentsRemoveController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\AssignmentsSearchController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\JubileesController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\MembersListController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\PositionsArchiveController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\PositionsDeleteController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\PositionsListController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\PositionsOfMemberController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\PositionsReorderController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\PositionsSaveController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SemestersDeleteController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SemestersGetController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SemestersListController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SemestersSaveController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SemestersSearchController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SettingsGetController;
use Kcms\Features\Semesters\Presentation\Api\Controllers\SettingsSaveController;

/**
 * The API operations of the Semesters feature (Presentation/Api/openapi.yaml).
 */
final readonly class SemestersApiEntry implements ApiRoutes
{
    public function __construct(private SemestersFacade $semesters) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/semesters.list', fn (): OperationHandler => new SemestersListController($this->semesters));
        $operations->register('v1/semesters.search', fn (): OperationHandler => new SemestersSearchController($this->semesters));
        $operations->register('v1/semesters.get', fn (): OperationHandler => new SemestersGetController($this->semesters));
        $operations->register('v1/semesters.save', fn (): OperationHandler => new SemestersSaveController($this->semesters));
        $operations->register('v1/semesters.delete', fn (): OperationHandler => new SemestersDeleteController($this->semesters));
        $operations->register('v1/semesters.positions.list', fn (): OperationHandler => new PositionsListController($this->semesters));
        $operations->register('v1/semesters.positions.save', fn (): OperationHandler => new PositionsSaveController($this->semesters));
        $operations->register('v1/semesters.positions.reorder', fn (): OperationHandler => new PositionsReorderController($this->semesters));
        $operations->register('v1/semesters.positions.archive', fn (): OperationHandler => new PositionsArchiveController($this->semesters));
        $operations->register('v1/semesters.positions.ofMember', fn (): OperationHandler => new PositionsOfMemberController($this->semesters));
        $operations->register('v1/semesters.positions.delete', fn (): OperationHandler => new PositionsDeleteController($this->semesters));
        $operations->register('v1/semesters.assignments.add', fn (): OperationHandler => new AssignmentsAddController($this->semesters));
        $operations->register('v1/semesters.assignments.remove', fn (): OperationHandler => new AssignmentsRemoveController($this->semesters));
        $operations->register('v1/semesters.assignments.search', fn (): OperationHandler => new AssignmentsSearchController($this->semesters));
        $operations->register('v1/semesters.assignments.discharge', fn (): OperationHandler => new AssignmentsDischargeController($this->semesters));
        $operations->register('v1/semesters.settings.get', fn (): OperationHandler => new SettingsGetController($this->semesters));
        $operations->register('v1/semesters.settings.save', fn (): OperationHandler => new SettingsSaveController($this->semesters));
        $operations->register('v1/semesters.jubilees', fn (): OperationHandler => new JubileesController($this->semesters));
        $operations->register('v1/semesters.members.list', fn (): OperationHandler => new MembersListController($this->semesters));
    }
}
