<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * Marks a facade method that checks no permission, because everyone may
 * call it, such as login (ADR 027). The architecture rule
 * FacadeMethodsCheckPermissions (ARCH-17) accepts a facade method only if
 * it calls Security::require() or carries this attribute; reviewers check
 * that the method really is public.
 */
#[\Attribute(\Attribute::TARGET_METHOD)]
final readonly class Unprotected {}
