<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\MemberPositionView;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberRefused;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydratePositionsOfMemberRequestFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\MemberPositionList;
use Kcms\Features\Semesters\Presentation\Api\Models\MemberPositionListPositionsItem;
use Kcms\Features\Semesters\Presentation\Api\Models\PositionsOfMemberRequestHydrator;

/**
 * v1/semesters.positions.ofMember: every position a member held.
 */
final readonly class PositionsOfMemberController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PositionsOfMemberRequestHydrator::hydrate($body);
        if ($input instanceof HydratePositionsOfMemberRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $positions = $this->semesters->positionsOfMember($input->memberId);
        if ($positions instanceof PositionsOfMemberFailure) {
            $problem = match (true) {
                $positions instanceof PositionsOfMemberDenied => Problem::permissionDenied($positions->principalIsAnonymous),
                $positions instanceof PositionsOfMemberRefused => match ($positions) {
                    PositionsOfMemberRefused::UnknownMember => SemestersModel::unknownMember(),
                },
                $positions instanceof PositionsOfMemberUnavailable => match ($positions) {
                    PositionsOfMemberUnavailable::DatabaseFailed, PositionsOfMemberUnavailable::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MemberPositionList(array_map(
            static fn (MemberPositionView $position): MemberPositionListPositionsItem => new MemberPositionListPositionsItem(
                $position->semesterName,
                $position->startsOn,
                $position->endsOn,
                $position->positionId,
                $position->positionName,
                $position->abbreviation,
                $position->isCharge,
                $position->isDischarged,
                $position->isCurrent,
            ),
            $positions,
        )));
    }
}
