import React, { useState } from 'react';
import { Bell, Plus, Trash2, Pencil, X, ArrowLeft, Users, Printer, PhoneCall } from 'lucide-react';
import type {
  Language,
  MadrasahProfile,
  Notice,
  NoticeCategory,
  NoticePriority,
  Student,
} from '../types';
import { formatDate, type TranslationDict } from '../i18n';
import { getTodayISO } from '../data/seed';
import { SendMessageModal } from './SendMessageModal';
import { VoiceNoticeModal } from './VoiceNoticeModal';
import { MadrasahHeaderBanner } from './MadrasahHeaderBanner';
import { PrintPreviewModal } from './PrintPreviewModal';
import { ReadOnlyBanner } from './ReadOnlyBanner';

interface NoticesViewProps {
  lang: Language;
  t: TranslationDict;
  profile: MadrasahProfile;
  students: Student[];
  notices: Notice[];
  onAddNotice: (notice: Omit<Notice, 'id'>) => void;
  onUpdateNotice: (notice: Notice) => void;
  onDeleteNotice: (id: string) => void;
  onBack?: () => void;
  readOnly?: boolean;
}

const CATEGORIES: NoticeCategory[] = ['general', 'exam', 'holiday', 'meeting'];
const PRIORITIES: NoticePriority[] = ['normal', 'important', 'urgent'];

const PRIORITY_RANK: Record<NoticePriority, number> = {
  urgent: 3,
  important: 2,
  normal: 1,
};

const PRIORITY_COLOR: Record<NoticePriority, string> = {
  urgent: 'text-[#B91C1C]',
  important: 'text-[#B45309]',
  normal: 'text-[#0F5C5C]',
};

export const NoticesView: React.FC<NoticesViewProps> = ({
  lang,
  t,
  profile,
  students,
  notices,
  onAddNotice,
  onUpdateNotice,
  onDeleteNotice,
  onBack,
  readOnly = false,
}) => {
  const [filterCategory, setFilterCategory] = useState<'all' | NoticeCategory>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('general');
  const [priority, setPriority] = useState<NoticePriority>('normal');
  const [date, setDate] = useState(getTodayISO());
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Send message modal state
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [messageInitialNotice, setMessageInitialNotice] = useState<Notice | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceInitialNotice, setVoiceInitialNotice] = useState<Notice | null>(null);
  const [printingNotice, setPrintingNotice] = useState<Notice | null>(null);

  const madrasahName = lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;

  const sorted = [...notices]
    .filter((n) => filterCategory === 'all' || n.category === filterCategory)
    .sort((a, b) => {
      if (b.date !== a.date) return b.date > a.date ? 1 : -1;
      const pa = PRIORITY_RANK[a.priority ?? 'normal'];
      const pb = PRIORITY_RANK[b.priority ?? 'normal'];
      return pb - pa;
    });

  const openCreateForm = () => {
    if (readOnly) return;
    setEditingNotice(null);
    setTitle('');
    setBody('');
    setCategory('general');
    setPriority('normal');
    setDate(getTodayISO());
    setError('');
    setShowForm(true);
  };

  const openEditForm = (notice: Notice) => {
    if (readOnly) return;
    setEditingNotice(notice);
    setTitle(notice.title);
    setBody(notice.body);
    setCategory(notice.category);
    setPriority(notice.priority ?? 'normal');
    setDate(notice.date);
    setError('');
    setShowForm(true);
  };

  const openMessageModal = (notice: Notice | null = null) => {
    if (readOnly) return;
    setMessageInitialNotice(notice);
    setMessageModalOpen(true);
  };

  const openVoiceModal = (notice: Notice | null = null) => {
    if (readOnly) return;
    setVoiceInitialNotice(notice);
    setVoiceModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!title.trim() || !body.trim()) {
      setError(t.notices.requiredError);
      return;
    }

    if (editingNotice) {
      onUpdateNotice({
        ...editingNotice,
        title: title.trim(),
        body: body.trim(),
        category,
        priority,
        date: date || getTodayISO(),
      });
    } else {
      onAddNotice({
        title: title.trim(),
        body: body.trim(),
        category,
        priority,
        date: date || getTodayISO(),
      });
    }

    setShowForm(false);
    setEditingNotice(null);
    setError('');
  };

  return (
    <div className="animate-fade-up space-y-4 pb-6">
      {/* Official Notice Board Header Banner */}
      <div className="surface-card overflow-hidden bg-white px-3 py-2.5 sm:px-5 sm:py-3">
        <MadrasahHeaderBanner variant="a4" alt={madrasahName} />
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DFECE9] text-[#102A2A] hover:bg-[#EBF5F2]"
              aria-label={t.menu.backToMenu}
            >
              <ArrowLeft className={`h-4.5 w-4.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#102A2A] sm:text-xl truncate">
              {t.notices.title}
            </h2>
            <p className="text-xs text-[#4D6A6A]">{t.notices.subtitle}</p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openVoiceModal(null)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FDF2EC] px-3.5 text-xs font-semibold text-[#B45309] hover:bg-[#FCE6DA] whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-4 w-4" />
              <span>{lang === 'bn' ? 'ভয়েস কল' : lang === 'ar' ? 'إشعار صوتي' : 'Voice Call'}</span>
            </button>
            <button
              type="button"
              onClick={() => openMessageModal(null)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E6F4F1] px-3.5 text-xs font-semibold text-[#0F5C5C] hover:bg-[#D5EBE6] whitespace-nowrap shrink-0"
            >
              <Users className="h-4 w-4" />
              <span>{lang === 'bn' ? 'সবার কাছে পাঠান' : lang === 'ar' ? 'إرسال للجميع' : 'Broadcast All'}</span>
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F5C5C] px-4 text-xs font-semibold text-white hover:bg-[#0A4343] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{t.notices.addNew}</span>
            </button>
          </div>
        )}
      </div>

      {readOnly && <ReadOnlyBanner lang={lang} />}

      {/* Category Filter Row */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setFilterCategory('all')}
          className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            filterCategory === 'all'
              ? 'bg-[#0F5C5C] text-white'
              : 'bg-white border border-[#DFECE9] text-[#4D6A6A] hover:bg-[#EBF5F2]'
          }`}
        >
          {t.notices.filterAll}
        </button>
        {CATEGORIES.map((cat) => {
          const active = filterCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0F5C5C] text-white'
                  : 'bg-white border border-[#DFECE9] text-[#4D6A6A] hover:bg-[#EBF5F2]'
              }`}
            >
              {t.noticeCategories[cat]}
            </button>
          );
        })}
      </div>

      {/* Notices Grid */}
      {sorted.length === 0 ? (
        <div className="surface-card px-6 py-12 text-center">
          <Bell className="mx-auto h-8 w-8 text-[#8CA8A8]" />
          <p className="mt-2 text-base font-semibold text-[#102A2A]">{t.notices.emptyTitle}</p>
          <p className="mt-1 text-sm text-[#4D6A6A]">{t.notices.emptyBody}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sorted.map((notice) => {
            const p = notice.priority ?? 'normal';
            return (
              <article
                key={notice.id}
                className="surface-card flex flex-col justify-between p-4 sm:p-5"
              >
                <div>
                  <p className="text-xs font-medium text-[#648282] tabular-nums">
                    <span className={`font-semibold ${PRIORITY_COLOR[p]}`}>
                      {t.noticePriorities[p]}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="text-[#0F5C5C]">{t.noticeCategories[notice.category]}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{formatDate(notice.date, lang)}</span>
                  </p>
                  <h3 className="mt-1.5 text-base font-bold text-[#102A2A]">{notice.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#315050] whitespace-pre-line">
                    {notice.body}
                  </p>
                </div>

                {/* Card Actions */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EEF5F3] pt-3">
                  {!readOnly ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openMessageModal(notice)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EBF5F2] px-3 text-xs font-semibold text-[#0F5C5C] hover:bg-[#DCECE8]"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>{lang === 'bn' ? 'সবাইকে পাঠান' : lang === 'ar' ? 'إرسال للجميع' : 'Send to All'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openVoiceModal(notice)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FDF2EC] px-2.5 text-xs font-semibold text-[#B45309] hover:bg-[#FCE6DA]"
                        title={lang === 'bn' ? 'ভয়েস নোটিশ ও কল' : lang === 'ar' ? 'إشعار صوتي واتصال' : 'Voice Notice & Call'}
                        aria-label={lang === 'bn' ? 'ভয়েস নোটিশ ও কল' : lang === 'ar' ? 'إشعار صوتي واتصال' : 'Voice Notice & Call'}
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>{lang === 'bn' ? 'কল' : lang === 'ar' ? 'اتصال' : 'Call'}</span>
                      </button>
                    </div>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPrintingNotice(notice)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2] hover:text-[#0F5C5C]"
                      aria-label={t.reports.printBtn}
                      title={t.reports.printBtn}
                    >
                      <Printer className="h-4 w-4" />
                    </button>
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditForm(notice)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2] hover:text-[#0F5C5C]"
                          aria-label={t.edit}
                          title={t.edit}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(notice.id)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-[#648282] hover:bg-red-50 hover:text-red-600"
                          aria-label={t.delete}
                          title={t.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Notice Modal */}
      {!readOnly && showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            className="animate-sheet-up max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7E5E2] sm:hidden" />
            <div className="flex items-center justify-between gap-3 border-b border-[#EBF3F1] pb-3">
              <h3 className="text-lg font-bold text-[#102A2A]">
                {editingNotice ? t.notices.editTitle : t.notices.addNew}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4D6A6A] hover:bg-[#EBF5F2]"
                aria-label={t.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.notices.noticeTitle} *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.notices.category}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NoticeCategory)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {t.noticeCategories[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.notices.priority}
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as NoticePriority)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {t.noticePriorities[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#315050]">
                    {t.notices.date}
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3 text-sm text-[#102A2A] tabular-nums focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#315050]">
                  {t.notices.noticeBody} *
                </label>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full rounded-xl border border-[#CEE0DC] bg-[#F9FCFB] px-3.5 py-2.5 text-sm text-[#102A2A] focus:border-[#0F5C5C] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[48px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] flex-1 rounded-xl bg-[#0F5C5C] text-sm font-semibold text-white hover:bg-[#0A4343]"
                >
                  {editingNotice ? t.notices.saveChanges : t.notices.publish}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {!readOnly && deletingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeletingId(null)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-[#102A2A]">{t.notices.deleteConfirm}</h3>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#EBF5F2] text-sm font-semibold text-[#102A2A]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteNotice(deletingId);
                  setDeletingId(null);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send Message to Guardian Modal */}
      {!readOnly && messageModalOpen && (
        <SendMessageModal
          lang={lang}
          t={t}
          profile={profile}
          students={students}
          notices={notices}
          initialNotice={messageInitialNotice}
          onOpenVoiceNotice={(n) => openVoiceModal(n)}
          onClose={() => setMessageModalOpen(false)}
        />
      )}

      {/* Voice Notice Recorder & Quick Call Modal */}
      {!readOnly && voiceModalOpen && (
        <VoiceNoticeModal
          lang={lang}
          t={t}
          profile={profile}
          students={students}
          notices={notices}
          initialNotice={voiceInitialNotice}
          onClose={() => setVoiceModalOpen(false)}
        />
      )}

      {/* Printable A4 Notice Preview Modal */}
      {printingNotice && (
        <PrintPreviewModal
          title={printingNotice.title}
          filename={`notice-${printingNotice.date}`}
          lang={lang}
          t={t}
          paperSize="a4"
          madrasahHeader={madrasahName}
          onClose={() => setPrintingNotice(null)}
        >
          <article
            className={`p-6 sm:p-9 ${
              lang === 'ar' ? 'print-font-ar' : lang === 'bn' ? 'print-font-bn' : ''
            }`}
          >
            <header className="border-b-2 border-[#0F5C5C] pb-4 text-center">
              <MadrasahHeaderBanner variant="a4" alt={madrasahName} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCEAE7] pt-2.5 text-xs text-[#4D6A6A]">
                <span className="font-semibold text-[#0F5C5C]">
                  {t.noticeCategories[printingNotice.category]} · {t.noticePriorities[printingNotice.priority ?? 'normal']}
                </span>
                <span className="tabular-nums">
                  {t.notices.date}: <strong className="text-[#102A2A]">{formatDate(printingNotice.date, lang)}</strong>
                </span>
              </div>
            </header>

            <div className="mt-7 min-h-[260px]">
              <h2 className="text-center text-lg font-bold text-[#102A2A] sm:text-xl">
                {printingNotice.title}
              </h2>
              <p className="mt-5 whitespace-pre-line text-sm leading-8 text-[#1E3B3B] sm:text-base">
                {printingNotice.body}
              </p>
            </div>

            <footer className="print-keep-together mt-14 flex items-end justify-end pt-4 text-center text-xs text-[#315050]">
              <div className="w-48">
                <div className="border-t border-dashed border-[#6D8C8C] pt-1.5 font-semibold text-[#102A2A]">
                  {t.reports.principalSign}
                </div>
                <p className="mt-0.5 text-[11px] text-[#4D6A6A]">{profile.principalName}</p>
              </div>
            </footer>
          </article>
        </PrintPreviewModal>
      )}
    </div>
  );
};
