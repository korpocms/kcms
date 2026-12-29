<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * One attribute of a block type (ADR 023): its name in the stored
 * attributes, the label the editor shows, and the rules for its value.
 *
 * @phpstan-sealed TextField|RichTextField|NumberField|ImageField|ChoiceField|LinkField|ListField
 */
interface Field
{
    public string $name { get; }

    public string $label { get; }

    public bool $isRequired { get; }
}
