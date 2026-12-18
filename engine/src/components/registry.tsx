import React from 'react';
import {Sequence, useVideoConfig} from 'remotion';
import type {Overlay} from '../schema';
import * as data from './data';
import * as text from './text';
import * as titles from './titles';
import * as diagrams from './diagrams';
import * as media from './media';
import * as type from './type';
import * as uh from './longform';

// Every overlay "type" usable in project.json. Add a component here to make it available.
export const registry: Record<string, React.FC<any>> = {
  BigStat: data.BigStat,
  BeforeAfter: data.BeforeAfter,
  BarCompare: data.BarCompare,
  CountingGrid: data.CountingGrid,
  StatCounter: data.StatCounter,
  ProgressCounter: data.ProgressCounter,
  LineChart: data.LineChart,
  TypewriterCard: text.TypewriterCard,
  QuoteHighlight: text.QuoteHighlight,
  Callout: text.Callout,
  SectionLabel: text.SectionLabel,
  Checklist: text.Checklist,
  PillTags: text.PillTags,
  CodePanel: text.CodePanel,
  PromptBar: text.PromptBar,
  LowerThird: text.LowerThird,
  Credit: text.Credit,
  AgendaList: text.AgendaList,
  CTA: text.CTA,
  WatchList: text.WatchList,
  ChapterCard: titles.ChapterCard,
  TitleCard: titles.TitleCard,
  EndCard: titles.EndCard,
  Timeline: diagrams.Timeline,
  SpineList: diagrams.SpineList,
  FlowDiagram: diagrams.FlowDiagram,
  Waveform: diagrams.Waveform,
  KeywordCaption: diagrams.KeywordCaption,
  LinkBar: diagrams.LinkBar,
  MockInput: diagrams.MockInput,
  Highlight: diagrams.Highlight,
  CardWall: media.CardWall,
  Mosaic: media.Mosaic,
  MediaPanel: media.MediaPanel,
  // Type kit
  TypeStack: type.TypeStack,
  WordCaption: type.WordCaption,
  StatementCard: type.StatementCard,
  ChapterDial: type.ChapterDial,
  LightLeak: type.LightLeak,
  NativeText: type.NativeText,
  SafeZone: type.SafeZone,
  // Long-form kit
  UHHeadline: uh.UHHeadline,
  UHPhrase: uh.UHPhrase,
  UHStatCards: uh.UHStatCards,
  UHList: uh.UHList,
  UHQuote: uh.UHQuote,
  UHNameTag: uh.UHNameTag,
  UHLessonNumber: uh.UHLessonNumber,
  UHLessons: uh.UHLessons,
  UHWhip: uh.UHWhip,
};

/** Talking-head: overlays drawn under the speaker box (big panels and walls). All others go on top. */
export const BEHIND = new Set(['MediaPanel', 'Mosaic']);

export const OverlayLayer: React.FC<{overlays: Overlay[]; filter?: (o: Overlay) => boolean}> = ({overlays, filter}) => {
  const {fps} = useVideoConfig();
  return (
    <>
      {overlays.filter(filter ?? (() => true)).map((o, i) => {
        const C = registry[o.type];
        if (!C) {
          console.warn(`Unknown overlay type: ${o.type}`);
          return null;
        }
        const from = Math.round(o.start * fps);
        const dur = Math.max(1, Math.round((o.end - o.start) * fps));
        return (
          <Sequence key={i} from={from} durationInFrames={dur} name={o.type} layout="none">
            <C {...(o.props ?? {})} dur={dur} />
          </Sequence>
        );
      })}
    </>
  );
};
