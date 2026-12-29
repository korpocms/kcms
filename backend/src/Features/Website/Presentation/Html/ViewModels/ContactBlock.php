<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\PublicApi\ContactProblem;
use Kcms\Features\Website\Domain\PublicApi\OpenContactFormFailure;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Presentation\Html\Views\ContactBlockState;
use Kcms\Features\Website\Presentation\Html\Views\ContactFieldState;
use Kcms\Features\Website\Presentation\Html\Views\ContactFormState;

/**
 * Maps a core/contact/v1 block to its view.
 */
final readonly class ContactBlock
{
    public const string TYPE = 'core/contact/v1';

    public const string TEMPLATE = 'contact-block.latte';

    public function __construct(private MarkdownRenderer $markdown) {}

    /**
     * The place of the block on its page, for links to it.
     */
    public static function anchor(string $blockId): string
    {
        return 'contact-'.$blockId;
    }

    /**
     * @param null|ContactForm $form null shows visitors no form
     */
    public function state(PageBlock $block, ?ContactForm $form): ContactBlockState
    {
        $title = $block->values->text('title');
        $text = $block->values->text('text');
        $isSent = null !== $form && $block->id === $form->sentBlockId;

        return new ContactBlockState(
            self::anchor($block->id),
            '' === $title ? null : $title,
            '' === $text ? null : $this->markdown->render($text),
            $isSent,
            null === $form || $isSent ? null : $this->form($block, $form),
            null === $form || !$form->isPreview ? null : self::editorNote($form->closed),
        );
    }

    /**
     * The form, or null while it is closed. Who has already filled it in
     * keeps it even then, with the text entered.
     */
    private function form(PageBlock $block, ContactForm $form): ?ContactFormState
    {
        $reply = $block->id === $form->reply?->blockId ? $form->reply : null;
        if (null === $reply && null !== $form->closed) {
            return null;
        }
        $anchor = self::anchor($block->id);
        $privacy = $block->values->text('privacy');
        $name = $email = $phone = $message = null;
        foreach ($reply->problems ?? [] as $problem) {
            match ($problem) {
                ContactProblem::NameMissing => $name = 'Gib deinen Namen an.',
                ContactProblem::NameInvalid => $name = 'Gib deinen Namen mit höchstens 100 Zeichen an.',
                ContactProblem::EmailMissing => $email = 'Gib deine E-Mail-Adresse an.',
                ContactProblem::EmailInvalid => $email = 'Gib eine gültige E-Mail-Adresse an, zum Beispiel name@beispiel.de.',
                ContactProblem::PhoneInvalid => $phone = 'Gib eine Telefonnummer mit höchstens 50 Zeichen an.',
                ContactProblem::MessageMissing => $message = 'Schreib eine Nachricht.',
                ContactProblem::MessageTooLong => $message = 'Kürze deine Nachricht auf höchstens 5000 Zeichen.',
                ContactProblem::MessageInvalid => $message = 'Die Nachricht enthält Steuerzeichen. Entferne sie.',
            };
        }
        // The first field to correct gets the focus.
        $first = match (true) {
            null !== $name => 'name',
            null !== $email => 'email',
            null !== $phone => 'phone',
            null !== $message => 'message',
            default => null,
        };

        return new ContactFormState(
            $form->action,
            $block->id,
            // The time of the first try stays, or a quick correction would look like a bot.
            $reply->input->token ?? $form->token,
            $anchor.'-website',
            new ContactFieldState($anchor.'-name', $reply->input->name ?? '', $name, 'name' === $first),
            new ContactFieldState($anchor.'-email', $reply->input->email ?? '', $email, 'email' === $first),
            new ContactFieldState($anchor.'-phone', $reply->input->phone ?? '', $phone, 'phone' === $first),
            new ContactFieldState($anchor.'-message', $reply->input->message ?? '', $message, 'message' === $first),
            '' === $privacy ? null : $this->markdown->render($privacy),
            $reply?->notice,
            !$form->isPreview,
        );
    }

    private static function editorNote(?OpenContactFormFailure $closed): ?string
    {
        return match ($closed) {
            null => null,
            OpenContactFormFailure::NoAddress => 'Besucher sehen das Kontaktformular nicht, weil keine Kontaktadresse eingetragen ist.',
            OpenContactFormFailure::MailNotConfigured => 'Besucher sehen das Kontaktformular nicht, weil der E-Mail-Versand nicht eingerichtet ist.',
            OpenContactFormFailure::SettingsUnreadable => 'Besucher sehen das Kontaktformular nicht, weil die Einstellungen gerade nicht gelesen werden können.',
        };
    }
}
