<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\MemberDatesHydrator;

/**
 * v1/members.dates.save: sets the days a member left and died.
 */
final readonly class DatesSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $input = MemberDatesHydrator::hydrate($request->jsonObject());

        try {
            return Response::model(MembersModel::member($this->members->saveDates($input->memberId, $input->leftAt, $input->diedAt)));
        } catch (MembersFailed $failed) {
            throw MembersModel::problem($failed);
        }
    }
}
