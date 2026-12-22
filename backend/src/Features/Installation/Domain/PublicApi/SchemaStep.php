<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * A step of the schema test of the setup's database step (ADR 025).
 */
enum SchemaStep
{
    case DropTables;
    case CreateTables;
    case CreateForeignKeys;
    case AlterTables;
    case WriteRows;
}
