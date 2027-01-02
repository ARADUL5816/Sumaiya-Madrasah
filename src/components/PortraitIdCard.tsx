import React from 'react';
import type { Language, MadrasahProfile, Student } from '../types';
import { toLocaleDigits, type TranslationDict } from '../i18n';

export const ID_CARD_WIDTH_MM = 54;
export const ID_CARD_HEIGHT_MM = 86;
export const ID_CARD_WIDTH_PX = 270; // 5px per mm (exact 54:86 ratio)
export const ID_CARD_HEIGHT_PX = 430; // 5px per mm (exact 54:86 ratio)

const DARK_GREEN = '#0B4F3E';
const DARK_GREEN_DEEP = '#073A2D';
const LIGHT_GOLD = '#D4B26A';
const GOLD_SOFT = '#FBF5E6';

interface PortraitIdCardProps {
  student: Student;
  profile: MadrasahProfile;
  qrDataUrl?: string;
  lang: Language;
  t: TranslationDict;
  academicYear: string;
  scale?: number;
  showCutGuides?: boolean;
  logoSrc?: string;
}

export const PortraitIdCard: React.FC<PortraitIdCardProps> = ({
  student,
  profile,
  qrDataUrl,
  lang,
  t,
  academicYear,
  scale = 1,
  showCutGuides = false,
  logoSrc = '/assets/madrasah-logo.png',
}) => {
  const isRtl = lang === 'ar';
  const madrasahName =
    lang === 'ar' ? profile.nameAr : lang === 'en' ? profile.nameEn : profile.nameBn;
  const year = student.academicYear || academicYear;
  const sectionText = student.section ? ` (${student.section})` : '';
  const classText = `${t.classes[student.classId]}${sectionText}`;

  const labels =
    lang === 'ar'
      ? {
          cardTitle: 'بطاقة هوية الطالب',
          father: 'الأب',
          address: 'العنوان',
          mobile: 'الهاتف',
          classLabel: 'الصف',
          roll: 'الرقم',
          year: 'العام',
          studentId: 'Student ID',
          scanNote: 'امسح رمز QR لتسجيل الحضور',
        }
      : lang === 'en'
        ? {
            cardTitle: 'STUDENT IDENTITY CARD',
            father: 'Father',
            address: 'Address',
            mobile: 'Mobile',
            classLabel: 'Class',
            roll: 'Roll',
            year: 'Year',
            studentId: 'Student ID',
            scanNote: 'Scan QR code for attendance',
          }
        : {
            cardTitle: 'শিক্ষার্থী পরিচয়পত্র',
            father: 'পিতার নাম',
            address: 'ঠিকানা',
            mobile: 'মোবাইল',
            classLabel: 'শ্রেণি ও শাখা',
            roll: 'রোল',
            year: 'শিক্ষাবর্ষ',
            studentId: 'Student ID',
            scanNote: 'হাজিরার জন্য QR কোড স্ক্যান করুন',
          };

  const bnFont = '"Adorsho Lipi", "AdorshoLipi", "Hind Siliguri", "Kalpurush", sans-serif';
  const enFont = '"Montserrat", "Plus Jakarta Sans", sans-serif';
  const fontFamily =
    lang === 'ar'
      ? '"Amiri", "Cairo", "Hind Siliguri", sans-serif'
      : lang === 'en'
        ? enFont
        : bnFont;

  const isBn = lang === 'bn';

  // Adorsho Lipi v1.0 is single-weight (400). Use solid micro text-shadow with
  // fontSynthesis: 'none' to create crisp filled bold without hollow faux-bold outlines.
  const solidBold = (color: string, strength: 'soft' | 'md' | 'strong' = 'md'): React.CSSProperties => {
    if (!isBn) {
      return {
        fontWeight: strength === 'strong' ? 800 : strength === 'md' ? 700 : 600,
      };
    }
    const px = strength === 'strong' ? 0.42 : strength === 'md' ? 0.28 : 0.2;
    const py = strength === 'strong' ? 0.24 : strength === 'md' ? 0.12 : 0.06;
    return {
      fontWeight: 400,
      fontSynthesis: 'none',
      textShadow:
        py > 0
          ? `${px}px 0 0 ${color}, -${px}px 0 0 ${color}, 0 ${py}px 0 ${color}, 0 -${py * 0.6}px 0 ${color}`
          : `${px}px 0 0 ${color}, -${px}px 0 0 ${color}`,
    };
  };

  const nameLen = madrasahName.trim().length;
  const headerNameSize =
    lang === 'en'
      ? nameLen > 32
        ? '11.5px'
        : '12.5px'
      : nameLen > 36
        ? '12.5px'
        : '14px';

  const cardInner = (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        width: `${ID_CARD_WIDTH_PX}px`,
        height: `${ID_CARD_HEIGHT_PX}px`,
        backgroundColor: '#FFFFFF',
        border: `2px solid ${DARK_GREEN}`,
        borderRadius: '15px',
        overflow: 'hidden',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        fontFamily,
        fontWeight: 400,
        fontSynthesis: isBn ? 'none' : undefined,
        color: '#102A2A',
        WebkitFontSmoothing: 'antialiased',
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      {/* Top Dark Green Header with Lanyard Slot, Clean Logo, Bigger Bold Name & Card Title */}
      <div
        style={{
          backgroundColor: DARK_GREEN,
          backgroundImage: `linear-gradient(180deg, ${DARK_GREEN} 0%, ${DARK_GREEN_DEEP} 100%)`,
          padding: '17px 5px 5px',
          textAlign: 'center',
          position: 'relative',
          borderBottom: `2px solid ${LIGHT_GOLD}`,
          flexShrink: 0,
        }}
      >
        {/* Punch-safe Lanyard Slot (top center, never touches logo or text) */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '5px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '48px',
            height: '9px',
            borderRadius: '999px',
            backgroundColor: '#FFFFFF',
            border: `1.25px solid ${LIGHT_GOLD}`,
            boxShadow: 'inset 0 1px 2px rgba(7, 58, 45, 0.25)',
          }}
        />

        {/* Real Madrasah Logo — tightly scaled inside circle so almost no excess white margin shows */}
        <div
          style={{
            width: '38px',
            height: '38px',
            margin: '0 auto 3px',
            borderRadius: '999px',
            backgroundColor: '#FFFFFF',
            border: `1.5px solid ${LIGHT_GOLD}`,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.22)',
          }}
        >
          <img
            src={logoSrc}
            alt={madrasahName}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: 'translateY(5%) scale(1.13)',
              display: 'block',
            }}
          />
        </div>

        <div
          style={{
            color: '#FFFFFF',
            fontFamily,
            fontSize: headerNameSize,
            lineHeight: 1.38,
            padding: '2px 1px 0',
            letterSpacing: lang === 'en' ? '0.01em' : '0',
            whiteSpace: nameLen <= 36 ? 'nowrap' : 'normal',
            ...solidBold('#FFFFFF', 'strong'),
          }}
        >
          {madrasahName}
        </div>

        <div
          style={{
            display: 'inline-block',
            marginTop: '2px',
            padding: '2px 10px 1.5px',
            borderRadius: '999px',
            backgroundColor: GOLD_SOFT,
            color: DARK_GREEN_DEEP,
            fontFamily,
            fontSize: lang === 'en' ? '7.5px' : '8.6px',
            lineHeight: 1.32,
            letterSpacing: lang === 'en' ? '0.08em' : '0',
            ...solidBold(DARK_GREEN_DEEP, 'md'),
          }}
        >
          {labels.cardTitle}
        </div>
      </div>

      {/* Middle Identity Section */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          padding: '5px 12px 2px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          backgroundColor: '#FFFFFF',
        }}
      >
        {/* Student Portrait Photo */}
        <div
          style={{
            width: '50px',
            height: '56px',
            borderRadius: '8px',
            border: `1.5px solid ${LIGHT_GOLD}`,
            backgroundColor: '#F2F7F5',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 1px 2px rgba(11, 79, 62, 0.1)',
          }}
        >
          {student.photoDataUrl ? (
            <img
              src={student.photoDataUrl}
              alt={student.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#73948B',
                backgroundColor: '#EDF4F1',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>

        {/* Prominent Bold Student Full Name (Extra top padding + lineHeight prevents Bengali ি/ী clipping) */}
        <div
          style={{
            marginTop: '2px',
            marginBottom: '2px',
            paddingTop: '4px',
            paddingBottom: '1px',
            fontFamily,
            fontSize: lang === 'en' ? '12.5px' : '14px',
            color: DARK_GREEN_DEEP,
            textAlign: 'center',
            lineHeight: 1.44,
            maxWidth: '100%',
            overflow: 'visible',
            ...solidBold(DARK_GREEN_DEEP, 'strong'),
          }}
        >
          {student.name}
        </div>

        {/* Clean Structured Details Table — Generous lineHeight & paddingTop keeps all Bengali ি/ী/ু crisp */}
        <div
          style={{
            width: '100%',
            fontFamily,
            fontSize: lang === 'en' ? '8.2px' : '8.8px',
            lineHeight: 1.42,
            borderTop: '1px solid #E1ECE8',
            paddingTop: '4px',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', paddingTop: '1.5px' }}>
            <span
              style={{
                color: '#0B4F3E',
                fontFamily,
                flexShrink: 0,
                minWidth: '58px',
                ...solidBold('#0B4F3E', 'md'),
              }}
            >
              {labels.father}:
            </span>
            <span
              style={{
                color: '#0D2620',
                fontFamily,
                paddingTop: '3px',
                paddingBottom: '1px',
                marginTop: '-2px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                ...solidBold('#0D2620', 'md'),
              }}
            >
              {student.guardianName}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', paddingTop: '1.5px' }}>
            <span
              style={{
                color: '#0B4F3E',
                fontFamily,
                flexShrink: 0,
                minWidth: '58px',
                ...solidBold('#0B4F3E', 'md'),
              }}
            >
              {labels.classLabel}:
            </span>
            <span
              style={{
                color: '#0D2620',
                fontFamily,
                paddingTop: '3px',
                paddingBottom: '1px',
                marginTop: '-2px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                ...solidBold('#0D2620', 'md'),
              }}
            >
              {classText}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px', paddingTop: '1px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
              <span
                style={{
                  color: '#0B4F3E',
                  fontFamily,
                  flexShrink: 0,
                  minWidth: '58px',
                  ...solidBold('#0B4F3E', 'md'),
                }}
              >
                {labels.roll}:
              </span>
              <span
                style={{
                  color: DARK_GREEN_DEEP,
                  fontFamily,
                  ...solidBold(DARK_GREEN_DEEP, 'md'),
                }}
              >
                {toLocaleDigits(student.roll, lang)}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', flexShrink: 0 }}>
              <span
                style={{
                  color: '#0B4F3E',
                  fontFamily,
                  flexShrink: 0,
                  ...solidBold('#0B4F3E', 'md'),
                }}
              >
                {labels.year}:
              </span>
              <span
                style={{
                  color: DARK_GREEN_DEEP,
                  fontFamily,
                  ...solidBold(DARK_GREEN_DEEP, 'md'),
                }}
              >
                {toLocaleDigits(year, lang)}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', paddingTop: '1px' }}>
            <span
              style={{
                color: '#0B4F3E',
                fontWeight: 700,
                flexShrink: 0,
                minWidth: '58px',
                fontFamily: enFont,
                fontSize: '7.8px',
                fontSynthesis: 'auto',
              }}
            >
              {labels.studentId}:
            </span>
            <span
              dir="ltr"
              style={{
                fontWeight: 700,
                color: DARK_GREEN_DEEP,
                fontFamily: enFont,
                fontSize: '8.2px',
                letterSpacing: '0.02em',
                fontSynthesis: 'auto',
              }}
            >
              {student.admissionNo}
            </span>
          </div>

          {student.address && (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', paddingTop: '1.5px' }}>
              <span
                style={{
                  color: '#0B4F3E',
                  fontFamily,
                  flexShrink: 0,
                  minWidth: '58px',
                  ...solidBold('#0B4F3E', 'md'),
                }}
              >
                {labels.address}:
              </span>
              <span
                style={{
                  color: '#0D2620',
                  fontFamily,
                  paddingTop: '2px',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  fontSize: lang === 'en' ? '8px' : '8.6px',
                  lineHeight: 1.38,
                  ...solidBold('#0D2620', 'md'),
                }}
              >
                {student.address}
              </span>
            </div>
          )}

          {student.phone && (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', paddingTop: '1px' }}>
              <span
                style={{
                  color: '#0B4F3E',
                  fontFamily,
                  flexShrink: 0,
                  minWidth: '58px',
                  ...solidBold('#0B4F3E', 'md'),
                }}
              >
                {labels.mobile}:
              </span>
              <span
                dir="ltr"
                style={{
                  color: DARK_GREEN_DEEP,
                  fontFamily: enFont,
                  fontWeight: 700,
                  fontSize: '8.3px',
                  letterSpacing: '0.02em',
                  fontSynthesis: 'auto',
                }}
              >
                {student.phone}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Large Scannable QR Code + Scan Instruction */}
      <div
        style={{
          padding: '2px 12px 3px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            padding: '3px',
            backgroundColor: '#FFFFFF',
            border: `1.5px solid ${DARK_GREEN}`,
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '84px',
            height: '84px',
            boxSizing: 'border-box',
          }}
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR"
              style={{ width: '76px', height: '76px', display: 'block', imageRendering: 'pixelated' }}
            />
          ) : (
            <div style={{ fontSize: '8px', fontFamily: enFont, color: '#6F8D84', textAlign: 'center' }}>QR</div>
          )}
        </div>

        <div
          style={{
            marginTop: '2px',
            paddingTop: '1.5px',
            fontFamily,
            fontSize: lang === 'en' ? '7.2px' : '8.2px',
            color: DARK_GREEN,
            textAlign: 'center',
            lineHeight: 1.35,
            ...solidBold(DARK_GREEN, 'md'),
          }}
        >
          {labels.scanNote}
        </div>
      </div>

      {/* Dark Green Contact Footer Strip with tiny Madrasah Logo Icon */}
      <div
        style={{
          backgroundColor: DARK_GREEN,
          borderTop: `1.75px solid ${LIGHT_GOLD}`,
          padding: '3px 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '5px',
          flexShrink: 0,
          lineHeight: 1.2,
        }}
      >
        <span
          style={{
            width: '13px',
            height: '13px',
            borderRadius: '999px',
            backgroundColor: '#FFFFFF',
            border: `1px solid ${LIGHT_GOLD}`,
            overflow: 'hidden',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <img
            src={logoSrc}
            alt=""
            aria-hidden="true"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: 'translateY(5%) scale(1.13)',
              display: 'block',
            }}
          />
        </span>
        <span
          dir="ltr"
          style={{
            color: '#FFFFFF',
            fontSize: '8.4px',
            fontWeight: 700,
            fontFamily: enFont,
            letterSpacing: '0.04em',
            fontSynthesis: 'auto',
          }}
        >
          ☎ {profile.phone || '01300-013254'}
        </span>
      </div>
    </div>
  );

  // When scaled for on-screen preview, preserve exact layout bounding box
  const scaledWrapper =
    scale === 1 ? (
      cardInner
    ) : (
      <div
        style={{
          width: `${Math.round(ID_CARD_WIDTH_PX * scale)}px`,
          height: `${Math.round(ID_CARD_HEIGHT_PX * scale)}px`,
          overflow: 'visible',
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            width: `${ID_CARD_WIDTH_PX}px`,
            height: `${ID_CARD_HEIGHT_PX}px`,
          }}
        >
          {cardInner}
        </div>
      </div>
    );

  if (!showCutGuides) {
    return scaledWrapper;
  }

  // Subtle printer crop / cut marks around exact 54mm x 86mm card boundary
  return (
    <div style={{ position: 'relative', display: 'inline-block', padding: '0' }}>
      <span aria-hidden="true" style={{ position: 'absolute', top: '-4mm', left: '0', width: '0.25mm', height: '3mm', backgroundColor: '#666' }} />
      <span aria-hidden="true" style={{ position: 'absolute', top: '0', left: '-4mm', width: '3mm', height: '0.25mm', backgroundColor: '#666' }} />
      <span aria-hidden="true" style={{ position: 'absolute', top: '-4mm', right: '0', width: '0.25mm', height: '3mm', backgroundColor: '#666' }} />
      <span aria-hidden="true" style={{ position: 'absolute', top: '0', right: '-4mm', width: '3mm', height: '0.25mm', backgroundColor: '#666' }} />
      <span aria-hidden="true" style={{ position: 'absolute', bottom: '-4mm', left: '0', width: '0.25mm', height: '3mm', backgroundColor: '#666' }} />
      <span aria-hidden="true" style={{ position: 'absolute', bottom: '0', left: '-4mm', width: '3mm', height: '0.25mm', backgroundColor: '#666' }} />
      <span aria-hidden="true" style={{ position: 'absolute', bottom: '-4mm', right: '0', width: '0.25mm', height: '3mm', backgroundColor: '#666' }} />
      <span aria-hidden="true" style={{ position: 'absolute', bottom: '0', right: '-4mm', width: '3mm', height: '0.25mm', backgroundColor: '#666' }} />
      {scaledWrapper}
    </div>
  );
};
