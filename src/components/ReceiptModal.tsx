import React from 'react';
import type { FeePayment, Language, MadrasahProfile, Student } from '../types';
import { formatCurrency, formatDate, formatMonth, toLocaleDigits, type TranslationDict } from '../i18n';
import { MadrasahHeaderBanner } from './MadrasahHeaderBanner';
import { PrintPreviewModal } from './PrintPreviewModal';

interface ReceiptModalProps {
  payment: FeePayment;
  student: Student | undefined;
  profile: MadrasahProfile;
  lang: Language;
  t: TranslationDict;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  payment,
  student,
  profile,
  lang,
  t,
  onClose,
}) => {
  const madrasahName = lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;
  const madrasahHeader = lang === 'bn' ? profile.nameBn : `${madrasahName} · ${profile.nameBn}`;

  return (
    <PrintPreviewModal
      title={`${t.fees.receiptTitle} — ${payment.receiptNo}`}
      filename={`receipt-${payment.receiptNo}`}
      lang={lang}
      t={t}
      paperSize="a5"
      madrasahHeader={madrasahHeader}
      onClose={onClose}
    >
      {/* Printable Receipt Paper */}
      <div
        className={`p-5 sm:p-7 ${
          lang === 'ar' ? 'print-font-ar' : lang === 'bn' ? 'print-font-bn' : ''
        }`}
      >
        {/* Header */}
        <div className="border-b-2 border-[#0F5C5C] pb-3.5 text-center">
          <MadrasahHeaderBanner variant="receipt" alt={madrasahName} />
          <p className="mt-2.5 text-sm font-bold text-[#102A2A] tracking-tight">{t.fees.receiptTitle}</p>
        </div>

          {/* Receipt Number & Date */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#315050]">
            <div>
              <span className="text-[#4D6A6A]">{t.fees.receiptNo}: </span>
              <span dir="ltr" className="inline-block font-bold text-[#102A2A] tabular-nums">{payment.receiptNo}</span>
            </div>
            <div>
              <span className="text-[#4D6A6A]">{t.fees.dateLabel}: </span>
              <span className="font-semibold text-[#102A2A] tabular-nums">{formatDate(payment.date, lang)}</span>
            </div>
          </div>

          {/* Student Info */}
          <div className="mt-4 space-y-2 rounded-xl bg-[#F4F8F7] p-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[#4D6A6A]">{t.fees.studentNameLabel}</span>
              <span className="font-bold text-[#102A2A] text-end">{student?.name ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#4D6A6A]">{t.fees.guardianLabel}</span>
              <span className="font-medium text-[#102A2A] text-end">{student?.guardianName ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#4D6A6A]">{t.fees.classRollLabel}</span>
              <span className="font-medium text-[#102A2A] text-end tabular-nums">
                {student
                  ? `${t.classes[student.classId]} · ${t.attendance.rollPrefix} ${toLocaleDigits(student.roll, lang)}`
                  : '—'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#4D6A6A]">{t.fees.monthLabel}</span>
              <span className="font-medium text-[#102A2A] text-end">{formatMonth(payment.month, lang)}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#4D6A6A]">{t.fees.methodLabel}</span>
              <span className="font-medium text-[#102A2A] text-end">{t.paymentMethods[payment.method]}</span>
            </div>
          </div>

          {/* Fee Table */}
          <div className="mt-4 overflow-hidden rounded-xl border border-[#DFECE9]">
            <table className="w-full text-sm">
              <thead className="bg-[#E6F4F1] text-[#0F5C5C]">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{t.fees.feeDescLabel}</th>
                  <th className="px-4 py-2.5 text-end font-semibold">{t.fees.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF3F1]">
                <tr>
                  <td className="px-4 py-3 text-[#102A2A]">
                    {t.feeTypes[payment.feeType]} ({formatMonth(payment.month, lang)})
                    {payment.note ? <p className="mt-0.5 text-xs text-[#4D6A6A]">{payment.note}</p> : null}
                  </td>
                  <td className="px-4 py-3 text-end font-medium text-[#102A2A] tabular-nums">
                    {formatCurrency(payment.amount + payment.discount, lang)}
                  </td>
                </tr>
                {payment.discount > 0 && (
                  <tr>
                    <td className="px-4 py-2.5 text-[#4D6A6A]">{t.fees.discountLabel}</td>
                    <td dir="ltr" className="px-4 py-2.5 text-end text-[#0F5C5C] tabular-nums">
                      -{formatCurrency(payment.discount, lang)}
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-[#F4F8F7] border-t border-[#D2E4E0]">
                <tr>
                  <td className="px-4 py-3 font-bold text-[#0F5C5C]">{t.fees.totalPaidLabel}</td>
                  <td className="px-4 py-3 text-end text-base font-bold text-[#0F5C5C] tabular-nums">
                    {formatCurrency(payment.amount, lang)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="mt-3 text-xs text-[#4D6A6A]">
            {t.fees.collectedByLabel}: <span className="font-medium text-[#102A2A]">{payment.collectedBy}</span>
          </p>

          {/* Signatures */}
          <div className="mt-10 grid grid-cols-2 gap-8 pt-2 text-center text-xs text-[#4D6A6A]">
            <div>
              <div className="border-t border-dashed border-[#8CA8A8] pt-1.5">{t.fees.guardianSign}</div>
            </div>
            <div>
              <div className="border-t border-dashed border-[#8CA8A8] pt-1.5">{t.fees.authoritySign}</div>
            </div>
          </div>

          <p className="mt-6 border-t border-[#EBF3F1] pt-3 text-center text-xs text-[#4D6A6A]">
            {t.fees.thankYouNote}
          </p>
        </div>
    </PrintPreviewModal>
  );
};
