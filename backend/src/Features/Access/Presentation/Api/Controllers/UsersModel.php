<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccountChangeProblem;
use Kcms\Features\Access\Domain\PublicApi\AccountChangeRejected;
use Kcms\Features\Access\Domain\PublicApi\UserAccount;
use Kcms\Features\Access\Domain\PublicApi\UserGroup;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\UserAccount as UserAccountModel;
use Kcms\Features\Access\Presentation\Api\Models\UserGroup as UserGroupModel;
use Kcms\Features\Access\Presentation\Api\Models\UserList;

/**
 * Maps accounts and refused account changes to the API (ADR 032).
 */
final class UsersModel
{
    private function __construct() {}

    public static function list(AccessFacade $access): UserList
    {
        return new UserList(array_map(
            static fn (UserAccount $user): UserAccountModel => new UserAccountModel(
                $user->id,
                $user->email,
                $user->displayName,
                $user->administrator,
                $user->blocked,
                $user->hasPassword,
                array_map(static fn (UserGroup $group): UserGroupModel => new UserGroupModel($group->reference, $group->displayName, $group->kind), $user->groups),
                $user->permissionNames,
                $user->canChangeAdministrator,
            ),
            $access->users(),
        ));
    }

    public static function problem(AccountChangeRejected $rejected): HttpProblem
    {
        $code = match ($rejected->problem) {
            AccountChangeProblem::UnknownUser => AccessErrorCode::UnknownUser,
            AccountChangeProblem::LastAdministrator => AccessErrorCode::LastAdministrator,
            AccountChangeProblem::OwnAdministration => AccessErrorCode::OwnAdministration,
        };

        return new HttpProblem(Problem::businessError($code->value, $rejected->getMessage()), $rejected);
    }
}
