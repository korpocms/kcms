<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\LinkMailAvailabilityFailure;
use Kcms\Features\Access\Domain\PublicApi\UserAccount;
use Kcms\Features\Access\Domain\PublicApi\UserGroup;
use Kcms\Features\Access\Domain\PublicApi\UsersDenied;
use Kcms\Features\Access\Domain\PublicApi\UsersFailure;
use Kcms\Features\Access\Domain\PublicApi\UsersUnavailable;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\LinkMail;
use Kcms\Features\Access\Presentation\Api\Models\UserAccount as UserAccountModel;
use Kcms\Features\Access\Presentation\Api\Models\UserGroup as UserGroupModel;
use Kcms\Features\Access\Presentation\Api\Models\UserList;

/**
 * Maps accounts and refused account changes to the API (ADR 032).
 */
final class UsersModel
{
    private function __construct() {}

    /**
     * The response with every account and whether links can be mailed,
     * or the problem why they cannot be listed.
     */
    public static function list(AccessFacade $access): Response
    {
        $users = $access->users();
        if ($users instanceof UsersFailure) {
            $problem = match (true) {
                $users instanceof UsersDenied => Problem::permissionDenied($users->principalIsAnonymous),
                $users instanceof UsersUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }
        $linkMail = $access->linkMailAvailability();
        if ($linkMail instanceof LinkMailAvailabilityFailure) {
            return Problem::permissionDenied($linkMail->principalIsAnonymous)->toResponse();
        }

        return Response::model(new UserList(array_map(
            static fn (UserAccount $user): UserAccountModel => new UserAccountModel(
                $user->id,
                $user->email,
                $user->displayName,
                $user->administrator,
                $user->blocked,
                $user->hasPassword,
                array_map(static fn (UserGroup $group): UserGroupModel => new UserGroupModel($group->reference, $group->displayName, $group->kind), $user->groups),
                $user->permissionNames,
                $user->canAdminister,
            ),
            $users,
        ), new LinkMail(null === $linkMail->problem, null === $linkMail->problem ? null : PasswordLinkModel::mailProblem($linkMail->problem))));
    }

    public static function unknownUser(): Problem
    {
        return Problem::businessError(AccessErrorCode::UnknownUser->value, 'No user has this ID.');
    }

    public static function lastAdministrator(): Problem
    {
        return Problem::businessError(AccessErrorCode::LastAdministrator->value, 'The last active administrator can be neither blocked nor lose administration.');
    }

    public static function noMember(): Problem
    {
        return Problem::businessError(AccessErrorCode::NoMember->value, 'Only administrators may use the CMS without a member.');
    }

    public static function ownAccount(): Problem
    {
        return Problem::businessError(AccessErrorCode::OwnAccount->value, 'Nobody changes the administration or block of their own account.');
    }
}
