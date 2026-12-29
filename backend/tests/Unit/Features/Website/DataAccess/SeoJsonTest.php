<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\DataAccess;

use Kcms\Features\Website\DataAccess\DecodeSeoFailure;
use Kcms\Features\Website\DataAccess\SeoJson;
use Kcms\Features\Website\Domain\Model\Seo;
use Kcms\Features\Website\Domain\Model\SocialImage;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SeoJsonTest extends TestCase
{
    public function testAttributesComeBackAsTheyWereStored(): void
    {
        $seo = new Seo('Ä "/"', 'Text', 'Teilen', 'Mehr', false, new SocialImage('i1', 'Das "Haus"', false));

        self::assertEquals($seo, SeoJson::decode(SeoJson::encode($seo)));
    }

    public function testARevisionWithoutAttributesHasNoneSet(): void
    {
        self::assertEquals(new Seo(), SeoJson::decode('{}'));
    }

    public function testOtherContentIsRefused(): void
    {
        self::assertSame(DecodeSeoFailure::NotJson, SeoJson::decode('{'));
        self::assertSame(DecodeSeoFailure::UnexpectedShape, SeoJson::decode('"x"'));
        self::assertSame(DecodeSeoFailure::UnexpectedShape, SeoJson::decode('{"isIndexed": "yes"}'));
        self::assertSame(DecodeSeoFailure::UnexpectedShape, SeoJson::decode('{"image": "i1"}'));
        self::assertSame(DecodeSeoFailure::UnexpectedShape, SeoJson::decode('{"image": {"id": "i1"}}'));
    }
}
