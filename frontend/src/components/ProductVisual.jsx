import React, { useState } from 'react';
import {
  BookOpen,
  BookMarked,
  NotebookPen,
  PenTool,
  Pencil,
  Ruler,
  Palette,
  Scissors,
  FolderOpen,
  ClipboardList,
  Sparkles,
  Tag,
} from 'lucide-react';

function getBookTheme(product) {
  const txt = `${product.subject || ''} ${product.title || ''}`.toLowerCase();

  if (txt.includes('21 most likely') || txt.includes('21 set')) {
    return {
      bg: 'from-amber-50 via-orange-50 to-amber-100/70',
      cover: 'from-amber-600 via-orange-700 to-red-800',
      accent: 'bg-yellow-300 text-slate-900',
      spine: 'bg-red-950/40',
      badge: 'NAVNEET 21 SET',
    };
  }
  if (txt.includes('digest')) {
    return {
      bg: 'from-indigo-50 via-slate-50 to-amber-50',
      cover: 'from-indigo-700 via-blue-800 to-slate-900',
      accent: 'bg-amber-400 text-slate-900',
      spine: 'bg-slate-950/40',
      badge: 'NAVNEET DIGEST',
    };
  }
  if (txt.includes('math') || txt.includes('algebra') || txt.includes('geometry')) {
    return {
      bg: 'from-blue-50 via-sky-50 to-indigo-100/70',
      cover: 'from-blue-600 via-blue-700 to-indigo-900',
      accent: 'bg-sky-200 text-blue-950',
      spine: 'bg-indigo-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('physics')) {
    return {
      bg: 'from-cyan-50 via-sky-50 to-blue-100/70',
      cover: 'from-cyan-700 via-blue-800 to-slate-900',
      accent: 'bg-cyan-200 text-cyan-950',
      spine: 'bg-slate-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('chemistry')) {
    return {
      bg: 'from-purple-50 via-fuchsia-50 to-indigo-100/70',
      cover: 'from-purple-700 via-violet-800 to-indigo-950',
      accent: 'bg-fuchsia-200 text-purple-950',
      spine: 'bg-purple-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('science') || txt.includes('biology') || txt.includes('evs') || txt.includes('environmental') || txt.includes('water')) {
    return {
      bg: 'from-emerald-50 via-teal-50 to-green-100/70',
      cover: 'from-emerald-600 via-teal-700 to-emerald-950',
      accent: 'bg-emerald-200 text-emerald-950',
      spine: 'bg-emerald-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('marathi')) {
    return {
      bg: 'from-orange-50 via-amber-50 to-orange-100/70',
      cover: 'from-orange-600 via-amber-700 to-orange-900',
      accent: 'bg-amber-200 text-orange-950',
      spine: 'bg-orange-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('hindi')) {
    return {
      bg: 'from-rose-50 via-red-50 to-pink-100/70',
      cover: 'from-rose-600 via-red-700 to-rose-950',
      accent: 'bg-rose-200 text-rose-950',
      spine: 'bg-rose-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('history') || txt.includes('civics') || txt.includes('political')) {
    return {
      bg: 'from-amber-50 via-stone-100 to-yellow-100/60',
      cover: 'from-amber-700 via-stone-800 to-amber-950',
      accent: 'bg-amber-200 text-amber-950',
      spine: 'bg-stone-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('geography')) {
    return {
      bg: 'from-teal-50 via-cyan-50 to-emerald-100/60',
      cover: 'from-teal-600 via-cyan-800 to-slate-900',
      accent: 'bg-teal-200 text-teal-950',
      spine: 'bg-slate-950/40',
      badge: getPublisherBadge(product),
    };
  }
  if (txt.includes('art') || txt.includes('play do learn')) {
    return {
      bg: 'from-pink-50 via-violet-50 to-amber-50',
      cover: 'from-pink-600 via-purple-700 to-indigo-800',
      accent: 'bg-yellow-200 text-purple-950',
      spine: 'bg-indigo-950/40',
      badge: getPublisherBadge(product),
    };
  }
  // Default (English / IT / General Textbook)
  return {
    bg: 'from-slate-100 via-blue-50 to-amber-50/60',
    cover: 'from-stationer-navy via-slate-800 to-slate-950',
    accent: 'bg-amber-400 text-slate-950',
    spine: 'bg-black/40',
    badge: getPublisherBadge(product),
  };
}

function getPublisherBadge(product) {
  const pub = (product.publisher || '').toLowerCase();
  if (pub.includes('balbharati') || pub.includes('msbshse')) return 'BALBHARATI';
  if (pub.includes('ncert')) return 'NCERT';
  if (pub.includes('navneet')) return 'NAVNEET';
  if (pub.includes('target')) return 'TARGET';
  return (product.publisher || 'TEXTBOOK').toUpperCase().slice(0, 14);
}

function getStationeryTheme(product) {
  const txt = `${product.subject || ''} ${product.title || ''}`.toLowerCase();

  if (txt.includes('notebook') || txt.includes('register') || txt.includes('long book') || txt.includes('longbook') || txt.includes('graph book') || txt.includes('drawing book') || txt.includes('practical') || txt.includes('project')) {
    return {
      bg: 'from-sky-50 via-indigo-50 to-blue-100/70',
      card: 'from-sky-600 to-indigo-700',
      iconBg: 'bg-white/20 text-white',
      Icon: NotebookPen,
      label: product.subject || 'Notebook',
      ruled: true,
    };
  }
  if (txt.includes('pen') && !txt.includes('pencil') && !txt.includes('sharpener')) {
    return {
      bg: 'from-blue-50 via-slate-50 to-cyan-100/70',
      card: 'from-blue-600 to-cyan-700',
      iconBg: 'bg-white/20 text-white',
      Icon: PenTool,
      label: product.subject || 'Writing Pen',
    };
  }
  if (txt.includes('pencil') || txt.includes('lead')) {
    return {
      bg: 'from-amber-50 via-yellow-50 to-orange-100/70',
      card: 'from-amber-500 to-orange-600',
      iconBg: 'bg-white/20 text-white',
      Icon: Pencil,
      label: product.subject || 'Pencil',
    };
  }
  if (txt.includes('geometry') || txt.includes('scale') || txt.includes('ruler')) {
    return {
      bg: 'from-emerald-50 via-teal-50 to-cyan-100/70',
      card: 'from-emerald-600 to-teal-700',
      iconBg: 'bg-white/20 text-white',
      Icon: Ruler,
      label: product.subject || 'Geometry & Scales',
    };
  }
  if (txt.includes('crayon') || txt.includes('pastel') || txt.includes('sketch') || txt.includes('color') || txt.includes('chart') || txt.includes('craft') || txt.includes('origami')) {
    return {
      bg: 'from-fuchsia-50 via-pink-50 to-amber-50',
      card: 'from-pink-600 via-fuchsia-600 to-purple-700',
      iconBg: 'bg-white/20 text-white',
      Icon: Palette,
      label: product.subject || 'Art & Craft',
    };
  }
  if (txt.includes('scissor')) {
    return {
      bg: 'from-rose-50 via-pink-50 to-slate-100',
      card: 'from-rose-600 to-pink-700',
      iconBg: 'bg-white/20 text-white',
      Icon: Scissors,
      label: 'Craft Scissors',
    };
  }
  if (txt.includes('exam') || txt.includes('clipboard') || txt.includes('pad')) {
    return {
      bg: 'from-slate-100 via-blue-50 to-slate-100',
      card: 'from-slate-700 to-stationer-navy',
      iconBg: 'bg-white/20 text-white',
      Icon: ClipboardList,
      label: 'Exam Essential',
    };
  }
  if (txt.includes('folder') || txt.includes('pouch') || txt.includes('cover')) {
    return {
      bg: 'from-teal-50 via-emerald-50 to-slate-100',
      card: 'from-teal-600 to-emerald-700',
      iconBg: 'bg-white/20 text-white',
      Icon: FolderOpen,
      label: product.subject || 'School Organizer',
    };
  }
  if (txt.includes('sticker') || txt.includes('label')) {
    return {
      bg: 'from-violet-50 via-amber-50 to-pink-50',
      card: 'from-violet-600 to-indigo-700',
      iconBg: 'bg-white/20 text-white',
      Icon: Tag,
      label: 'Name Labels',
    };
  }
  // Erasers, Sharpeners, Glue, Tape, Stapler, Correction Pen
  return {
    bg: 'from-amber-50 via-slate-50 to-sky-50',
    card: 'from-stationer-navy to-blue-800',
    iconBg: 'bg-white/20 text-amber-300',
    Icon: Sparkles,
    label: product.subject || 'School Supply',
  };
}

/**
 * Displays the product's real uploaded photo if available,
 * or renders a crisp, studio-quality Book Cover / Branded Stationery Visual automatically.
 */
export default function ProductVisual({ product, size = 'card' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (product?.image_url && !imgFailed) {
    return (
      <img
        src={product.image_url}
        alt={product.title}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        loading="lazy"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const isDetail = size === 'detail';
  const isBook = product?.product_type !== 'stationery';

  if (isBook) {
    const theme = getBookTheme(product || {});
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${theme.bg} flex items-center justify-center ${
          isDetail ? 'p-8 sm:p-12' : 'p-4'
        } select-none`}
      >
        {/* 3D Styled Book Cover */}
        <div
          className={`relative bg-gradient-to-br ${theme.cover} text-white rounded-r-xl rounded-l-sm shadow-xl flex flex-col justify-between overflow-hidden group-hover:scale-[1.03] transition-transform duration-300 ${
            isDetail ? 'w-64 sm:w-72 h-80 sm:h-96 p-6' : 'w-[68%] h-[92%] p-3'
          }`}
        >
          {/* Book Spine Highlight */}
          <div className={`absolute inset-y-0 left-0 ${isDetail ? 'w-4' : 'w-2.5'} ${theme.spine} border-r border-white/15`} />
          {/* Decorative corner glow */}
          <div className="absolute -right-8 -top-8 w-24 h-24 rounded-full bg-white/10 blur-xl pointer-events-none" />

          {/* Top Publisher Pill */}
          <div className={`relative z-10 flex items-center justify-between gap-1 ${isDetail ? 'pl-3' : 'pl-2'}`}>
            <span
              className={`font-black tracking-wider uppercase rounded px-1.5 py-0.5 ${theme.accent} ${
                isDetail ? 'text-[11px]' : 'text-[8px]'
              }`}
            >
              {theme.badge}
            </span>
            <BookMarked className={`text-white/60 shrink-0 ${isDetail ? 'w-5 h-5' : 'w-3.5 h-3.5'}`} />
          </div>

          {/* Center Title */}
          <div className={`relative z-10 my-auto ${isDetail ? 'pl-3 space-y-2' : 'pl-2 space-y-1'}`}>
            <p
              className={`font-serif font-bold leading-snug text-white drop-shadow-sm ${
                isDetail ? 'text-xl line-clamp-4' : 'text-[11px] sm:text-xs line-clamp-3'
              }`}
            >
              {product.title}
            </p>
            {product.subject && (
              <p className={`text-white/75 font-medium ${isDetail ? 'text-xs' : 'text-[9px]'} truncate`}>
                {product.subject}
              </p>
            )}
          </div>

          {/* Bottom Class Strip */}
          <div
            className={`relative z-10 border-t border-white/20 pt-1.5 flex items-center justify-between ${
              isDetail ? 'pl-3 text-xs' : 'pl-2 text-[9px]'
            }`}
          >
            <span className="font-bold text-amber-300 uppercase tracking-wide truncate">
              {product.educational_class || 'School Edition'}
            </span>
            <span className="text-white/70 font-semibold shrink-0">{product.language || 'EN'}</span>
          </div>
        </div>
      </div>
    );
  }

  // Stationery Studio Card
  const st = getStationeryTheme(product || {});
  const IconComp = st.Icon || BookOpen;
  const brandLabel = (product.publisher || 'CHETAN STATIONERS').toUpperCase();

  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${st.bg} flex items-center justify-center ${
        isDetail ? 'p-8 sm:p-12' : 'p-4'
      } select-none`}
    >
      <div
        className={`relative w-full h-full max-w-[88%] max-h-[90%] rounded-2xl bg-gradient-to-br ${st.card} text-white shadow-lg flex flex-col justify-between overflow-hidden group-hover:scale-[1.03] transition-transform duration-300 ${
          isDetail ? 'p-7' : 'p-3.5'
        }`}
      >
        {/* Subtle ruled lines pattern for notebooks */}
        {st.ruled && (
          <div
            className="absolute inset-0 opacity-10 pointer-events-none"
            style={{
              backgroundImage: 'repeating-linear-gradient(to bottom, transparent, transparent 14px, #ffffff 14px, #ffffff 15px)',
            }}
          />
        )}
        <div className="absolute -right-8 -bottom-8 w-28 h-28 rounded-full bg-white/10 blur-xl pointer-events-none" />

        {/* Top Brand + Type */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span
            className={`font-black tracking-wider uppercase bg-white/20 backdrop-blur-sm rounded-md px-2 py-0.5 truncate max-w-[75%] ${
              isDetail ? 'text-xs' : 'text-[8.5px]'
            }`}
          >
            {brandLabel}
          </span>
          <span className={`text-white/80 font-semibold shrink-0 ${isDetail ? 'text-xs' : 'text-[8.5px]'}`}>
            ₹{Math.round(product.discounted_price || product.price || 0)}
          </span>
        </div>

        {/* Center Icon */}
        <div className="relative z-10 flex flex-col items-center justify-center my-auto text-center gap-1.5">
          <div
            className={`${st.iconBg} rounded-2xl flex items-center justify-center shadow-inner ${
              isDetail ? 'w-20 h-20' : 'w-11 h-11'
            }`}
          >
            <IconComp className={isDetail ? 'w-10 h-10' : 'w-5 h-5'} />
          </div>
          {isDetail && (
            <p className="font-serif font-bold text-lg leading-snug text-white mt-2 line-clamp-2 max-w-xs">
              {product.title}
            </p>
          )}
        </div>

        {/* Bottom Label */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/20 pt-1.5">
          <span className={`font-bold text-amber-200 truncate ${isDetail ? 'text-xs' : 'text-[9px]'}`}>
            {st.label}
          </span>
          <span className={`text-white/75 truncate ${isDetail ? 'text-xs' : 'text-[8.5px]'}`}>
            {product.sku || 'Stationery'}
          </span>
        </div>
      </div>
    </div>
  );
}
