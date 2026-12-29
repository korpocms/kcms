<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\StatisticsBlockState;
use Kcms\Features\Website\Presentation\Html\Views\StatisticState;

/**
 * Maps the values of a core/statistics/v1 block to its view.
 */
final readonly class StatisticsBlock
{
    public const string TYPE = 'core/statistics/v1';

    public const string TEMPLATE = 'statistics-block.latte';

    public function state(BlockValues $values): StatisticsBlockState
    {
        $title = $values->text('title');

        return new StatisticsBlockState('' === $title ? null : $title, array_map(
            static fn (BlockValues $entry): StatisticState => new StatisticState($entry->text('number'), $entry->text('label')),
            $values->entries('statistics'),
        ));
    }
}
