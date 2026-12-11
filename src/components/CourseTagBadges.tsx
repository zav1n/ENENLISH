import React from 'react';
import {
  AlignLeft,
  BookOpen,
  FileText,
  Headphones,
  Keyboard,
  Layers,
  MessageSquareText,
  Mic,
  PenLine,
  Puzzle,
  Volume2,
} from 'lucide-react';
import { CONTENT_TYPE_META, ROOM_MODE_META } from '../lib/courseTaxonomy';
import type { CourseContentType, RoomModeId } from '../types';

export function getContentTypeIcon(type: CourseContentType, className = 'h-3 w-3') {
  switch (type) {
    case 'article':
      return <FileText className={className} />;
    case 'sentence':
      return <MessageSquareText className={className} />;
    case 'word':
      return <Layers className={className} />;
  }
}

export function getRoomModeIcon(mode: RoomModeId, className = 'h-3 w-3') {
  switch (mode) {
    case 'listen':
      return <Headphones className={className} />;
    case 'read':
      return <BookOpen className={className} />;
    case 'fill':
      return <PenLine className={className} />;
    case 'dictation':
      return <Keyboard className={className} />;
    case 'blind':
      return <Volume2 className={className} />;
    case 'shadow':
      return <AlignLeft className={className} />;
    case 'puzzle':
      return <Puzzle className={className} />;
    case 'speaking':
      return <Mic className={className} />;
  }
}

export const ContentTypeBadges: React.FC<{
  types: CourseContentType[];
  dark?: boolean;
}> = ({ types, dark = false }) => (
  <span className="inline-flex flex-wrap items-center gap-1">
    {types.map((t) => {
      const meta = CONTENT_TYPE_META[t];
      return (
        <span
          key={t}
          title={`课程标识：${meta.label}（${meta.desc}）`}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
            dark ? meta.darkClass : meta.lightClass
          }`}
        >
          {getContentTypeIcon(t, 'h-3 w-3')}
          <span>{meta.label}</span>
        </span>
      );
    })}
  </span>
);

export const RoomModeBadges: React.FC<{
  modes: RoomModeId[];
  dark?: boolean;
  compact?: boolean;
}> = ({ modes, dark = false, compact = false }) => (
  <div className="flex flex-wrap items-center gap-1">
    {modes.map((m) => {
      const meta = ROOM_MODE_META[m];
      return (
        <span
          key={m}
          title={`学习模式：${meta.label} — ${meta.desc}`}
          className={`inline-flex items-center gap-1 rounded-md font-semibold ${
            compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
          } ${dark ? meta.darkClass : meta.lightClass}`}
        >
          {getRoomModeIcon(m, compact ? 'h-2.5 w-2.5' : 'h-3 w-3')}
          <span>{meta.label}</span>
        </span>
      );
    })}
  </div>
);
