import { ExternalLink, Mail, MessageSquare, Clock } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout';
import { useSite } from '../contexts/SiteContext';
import { isValidDestinationUrl } from '../utils/formatters';

export default function Contact() {
  const { content, settings } = useSite();

  const contactUrl = settings.contact_destination_url?.trim() || '';
  const hasContactUrl = isValidDestinationUrl(contactUrl);

  return (
    <MainLayout>
      <section className="relative overflow-hidden border-b border-[#29231F] bg-halftone">
        <div
          className="pointer-events-none absolute inset-0 bg-texture-mesh opacity-85"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs uppercase tracking-widest text-[#E8DDCE]/65">
            Chor Bazzar Administration
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
            {content.contact_heading || 'Contact Admin'}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#E8DDCE]/75 max-w-2xl leading-relaxed">
            {content.contact_description}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Direct Contact Admin Action */}
        <div className="relative overflow-hidden rounded-2xl border border-[#795B45]/40 bg-texture-surface p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="pointer-events-none absolute inset-0 bg-halftone-dense opacity-45" aria-hidden="true" />
          <div className="relative space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-white">
              Purchasing a Premium Resource?
            </h2>
            <p className="text-sm text-[#E8DDCE]/80 leading-relaxed max-w-xl">
              {content.contact_promo_text}
            </p>
          </div>

          {hasContactUrl ? (
            <a
              href={contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="relative inline-flex items-center justify-center gap-2 rounded-xl bg-[#795B45] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors whitespace-nowrap shrink-0 min-h-[46px]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {settings.contact_button_label || 'Contact Admin'}
            </a>
          ) : (
            <div className="relative rounded-lg border border-[#29231F] bg-[#111111] px-4 py-3 text-xs text-[#E8DDCE]/75">
              Admin contact destination has not been configured yet.
            </div>
          )}
        </div>

        {/* Contact Channels */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-[#29231F] bg-texture-surface p-6">
            <MessageSquare className="h-5 w-5 text-[#795B45]" aria-hidden="true" />
            <h3 className="mt-4 font-display text-base font-semibold text-white">Discord</h3>
            <p className="mt-1.5 text-sm text-[#E8DDCE]/80 break-all">
              {settings.contact_discord_handle || 'Not yet configured'}
            </p>
          </div>

          <div className="rounded-2xl border border-[#29231F] bg-texture-surface p-6">
            <Mail className="h-5 w-5 text-[#795B45]" aria-hidden="true" />
            <h3 className="mt-4 font-display text-base font-semibold text-white">Email</h3>
            <p className="mt-1.5 text-sm text-[#E8DDCE]/80 break-all">
              {settings.contact_email || 'Not yet configured'}
            </p>
          </div>

          <div className="rounded-2xl border border-[#29231F] bg-texture-surface p-6">
            <Clock className="h-5 w-5 text-[#795B45]" aria-hidden="true" />
            <h3 className="mt-4 font-display text-base font-semibold text-white">Availability</h3>
            <p className="mt-1.5 text-sm text-[#E8DDCE]/80">
              {settings.support_hours || 'Not yet configured'}
            </p>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
